/* eslint-disable global-require */
export {};

type Handler = (payload?: unknown) => void;
class FakeAd {
  static created: FakeAd[] = [];

  loaded = false;

  handlers: Record<string, Handler[]> = {};

  show = jest.fn(async () => { this.emit('opened'); });

  destroy = jest.fn();

  load = jest.fn();

  constructor(readonly unit: string, readonly options: any) { FakeAd.created.push(this); }

  static createForAdRequest(unit: string, options: any) { return new FakeAd(unit, options); }

  addAdEventListener(type: string, fn: Handler) { (this.handlers[type] ??= []).push(fn); }

  emit(type: string, payload?: unknown) {
    if (type.endsWith('loaded')) this.loaded = true;
    this.handlers[type]?.forEach(fn => fn(payload));
  }
}

const mockAd = FakeAd;
const mockFetchStatus = jest.fn();
const mockCost = jest.fn((_action: string) => 5);
let mockCanRequestAds = true;
const mockInitialize = jest.fn(async () => []);

jest.mock('react-native-google-mobile-ads', () => ({
  InterstitialAd: mockAd,
  RewardedAd: mockAd,
  AdEventType: { LOADED: 'loaded', OPENED: 'opened', CLOSED: 'closed', ERROR: 'error' },
  RewardedAdEventType: { LOADED: 'rewarded_loaded', EARNED_REWARD: 'rewarded_earned_reward' },
  MaxAdContentRating: { T: 'T' },
  AdsConsentPrivacyOptionsRequirementStatus: { REQUIRED: 'REQUIRED' },
  AdsConsent: {
    gatherConsent: jest.fn(async () => ({})),
    getConsentInfo: jest.fn(async () => ({ canRequestAds: mockCanRequestAds })),
  },
  MobileAds: () => ({ setRequestConfiguration: jest.fn(async () => {}), initialize: mockInitialize }),
}));
jest.mock('../../src/features/ads/adUnits', () => ({
  INTERSTITIAL_UNIT_ID: 'inter', REWARDED_UNIT_ID: 'reward', TEST_DEVICE_IDS: [],
}));
jest.mock('../../src/features/ads/api/adsApi', () => ({ fetchAdsStatus: mockFetchStatus }));
jest.mock('@utilities/crashlytics', () => ({ logError: jest.fn() }));
jest.mock('@utilities/pricing', () => ({ costOf: mockCost }));
jest.mock('@features/home/profileSlice', () => ({ loadProfile: () => ({ type: 'profile/load' }) }));
jest.mock('@utilities/store', () => {
  const { combineReducers, configureStore } = require('@reduxjs/toolkit');
  const ads = require('../../src/features/ads/adsSlice').default;
  return {
    store: configureStore({
      reducer: combineReducers({
        ads,
        profile: (state: any, action: any) => {
          const plan = action.type === 'test/plan' ? action.payload : state?.data.plan ?? 'free';
          return { data: { id: 'u1', plan } };
        },
      }),
    }),
  };
});

const STATUS = {
  showAds: true,
  interstitial: { everyActions: 2, minSecondsBetween: 120, dailyMax: 8 },
  rewarded: { enabled: true, gems: 2, limit: 5, remaining: 5, nextAvailableAt: null },
};

let service: typeof import('../../src/features/ads/adsService');
let store: any;
const flush = () => jest.advanceTimersByTimeAsync(0);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 31, 12) });
  jest.resetModules();
  FakeAd.created = [];
  mockCanRequestAds = true;
  mockInitialize.mockClear();
  mockFetchStatus.mockReset();
  service = require('../../src/features/ads/adsService');
  store = require('@utilities/store').store;
  require('react-native').AppState.currentState = 'active';
  store.dispatch(require('../../src/features/ads/adsSlice').setAdsStatus(STATUS));
});
afterEach(() => jest.useRealTimers());

async function loadedInterstitial() {
  await service.preloadInterstitial();
  const ad = FakeAd.created[FakeAd.created.length - 1];
  ad.emit('loaded');
  return ad;
}

describe('adBreak', () => {
  it('shows an ad after the second free action, then waits for the gap', async () => {
    const ad = await loadedInterstitial();
    service.adBreak();
    await jest.advanceTimersByTimeAsync(1000);
    expect(ad.show).not.toHaveBeenCalled();
    service.adBreak();
    await jest.advanceTimersByTimeAsync(1000);
    expect(ad.show).toHaveBeenCalledTimes(1);

    ad.emit('closed');
    await flush();
    const next = FakeAd.created[1];
    next.emit('loaded');
    service.adBreak();
    service.adBreak();
    await jest.advanceTimersByTimeAsync(1000);
    expect(next.show).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(120_000);
    service.adBreak();
    await jest.advanceTimersByTimeAsync(1000);
    expect(next.show).toHaveBeenCalledTimes(1);
  });

  it('ignores actions paid with gems, and counts them when free', async () => {
    const ad = await loadedInterstitial();
    service.adBreak('addItem');
    service.adBreak('addItem');
    expect(store.getState().ads.history.actionsSinceAd).toBe(0);
    mockCost.mockReturnValueOnce(0);
    service.adBreak('addItem');
    expect(store.getState().ads.history.actionsSinceAd).toBe(1);
    expect(ad.show).not.toHaveBeenCalled();
  });

  it('never shows ads to a paid plan, even with a stale status', async () => {
    const ad = await loadedInterstitial();
    store.dispatch({ type: 'test/plan', payload: 'standard' });
    service.adBreak();
    service.adBreak();
    await jest.advanceTimersByTimeAsync(1000);
    expect(ad.show).not.toHaveBeenCalled();
  });

  it('does not pop up over a backgrounded app', async () => {
    const ad = await loadedInterstitial();
    service.adBreak();
    service.adBreak();
    require('react-native').AppState.currentState = 'background';
    await jest.advanceTimersByTimeAsync(1000);
    expect(ad.show).not.toHaveBeenCalled();
  });
});

it('requests nothing without consent', async () => {
  mockCanRequestAds = false;
  await service.preloadInterstitial();
  expect(await service.loadRewardedAd('u1')).toBe(false);
  expect(mockInitialize).not.toHaveBeenCalled();
  expect(FakeAd.created).toHaveLength(0);
});

describe('rewarded ads', () => {
  const load = async () => {
    const ready = service.loadRewardedAd('u1');
    await flush();
    const ad = FakeAd.created[0];
    ad.emit('rewarded_loaded');
    expect(await ready).toBe(true);
    return ad;
  };

  it('sends the user to Google and waits for the server to pay', async () => {
    const ad = await load();
    const { userId, customData } = ad.options.serverSideVerificationOptions;
    expect(userId).toBe('u1');
    const played = service.playRewardedAd();
    ad.emit('rewarded_earned_reward');
    ad.emit('closed');
    expect(await played).toBe(customData);

    mockFetchStatus
      .mockResolvedValueOnce({ ...STATUS, credited: false })
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ ...STATUS, credited: true });
    const paid = service.waitForAdReward(customData);
    await jest.advanceTimersByTimeAsync(6000);
    expect(await paid).toBe(true);
    expect(mockFetchStatus).toHaveBeenLastCalledWith(customData);
  });

  it('pays nothing when closed early', async () => {
    const ad = await load();
    const played = service.playRewardedAd();
    ad.emit('closed');
    expect(await played).toBeNull();
  });

  it('gives up on an ad that does not load, and tries a new one next time', async () => {
    const ready = service.loadRewardedAd('u1');
    await jest.advanceTimersByTimeAsync(20_000);
    expect(await ready).toBe(false);
    service.loadRewardedAd('u1');
    await flush();
    expect(FakeAd.created).toHaveLength(2);
  });
});
