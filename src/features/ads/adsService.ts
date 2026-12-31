/**
 * adsService.ts — the only file that talks to the AdMob SDK.
 *
 * - `startAds()`: consent (UMP), then the SDK. Nothing is requested before.
 * - `adBreak()`: call it when the user finishes a free action.
 * - `loadRewardedAd()` / `playRewardedAd()`: watch an ad, earn gems.
 */

import { AppState } from 'react-native';
import {
  AdEventType,
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
  InterstitialAd,
  MaxAdContentRating,
  MobileAds,
  RequestOptions,
  RewardedAd,
  RewardedAdEventType,
} from 'react-native-google-mobile-ads';

import { loadProfile } from '@features/home/profileSlice';
import { logError } from '@utilities/crashlytics';
import { ActionKey, costOf } from '@utilities/pricing';
import { RootState, store } from '@utilities/store';
import { canShowInterstitial } from './adPolicy';
import {
  freeActionCompleted,
  interstitialShown,
  loadAdsStatus,
  rewardedShown,
  setAdsStatus,
} from './adsSlice';
import { INTERSTITIAL_UNIT_ID, REWARDED_UNIT_ID, TEST_DEVICE_IDS } from './adUnits';
import { fetchAdsStatus } from './api/adsApi';

// ─── Request ──────────────────────────────────────────────────────────────────

/**
 * A hint, not a filter: AdMob has no way to ask only for fashion ads. The rest
 * is done in the console, by blocking the categories that don't fit.
 */
const FASHION: RequestOptions = {
  contentUrl: 'https://goryuz.com',
  keywords: [
    'moda', 'ropa', 'accesorios', 'maquillaje', 'belleza', 'zapatos', 'bolsos', 'joyería',
    'fashion', 'clothing', 'accessories', 'makeup', 'beauty', 'shoes', 'handbags', 'jewelry',
  ],
};

/** Google discards an ad an hour after loading it. */
const AD_TTL_MS = 55 * 60 * 1000;
const isFresh = (loadedAt: number) => Date.now() - loadedAt < AD_TTL_MS;

/** "No ad to show" is an everyday answer, not a failure. */
function logAdError(err: unknown, context: string): void {
  const code = String((err as { code?: unknown })?.code ?? '');
  if (!code.includes('no-fill') && !code.includes('network-error')) logError(err, context);
}

// ─── Start ────────────────────────────────────────────────────────────────────

let starting: Promise<boolean> | null = null;

async function start(): Promise<boolean> {
  try {
    await AdsConsent.gatherConsent();
  } catch (err) {
    // Offline or no message published: a previous session's answer still counts.
    logAdError(err, 'ads/consent');
  }
  const { canRequestAds } = await AdsConsent.getConsentInfo();
  if (!canRequestAds) return false;

  await MobileAds().setRequestConfiguration({
    maxAdContentRating: MaxAdContentRating.T,
    testDeviceIdentifiers: ['EMULATOR', ...TEST_DEVICE_IDS],
  });
  await MobileAds().initialize();
  return true;
}

/** Safe to call many times: it only runs again if the last attempt failed. */
export function startAds(): Promise<boolean> {
  if (!starting) {
    starting = start()
      .catch(err => {
        logError(err, 'ads/start');
        return false;
      })
      .then(ok => {
        if (!ok) starting = null;
        return ok;
      });
  }
  return starting;
}

// ─── Interstitial ─────────────────────────────────────────────────────────────

/** Time for the sheet to close and the result to be seen before the ad. */
const BREAK_DELAY_MS = 900;

let interstitial: { ad: InterstitialAd; loadedAt: number } | null = null;

/** Loads the next full-screen ad ahead of time: one that arrives late interrupts. */
export async function preloadInterstitial(): Promise<void> {
  if (!INTERSTITIAL_UNIT_ID || !(await startAds())) return;
  if (interstitial && (!interstitial.loadedAt || isFresh(interstitial.loadedAt))) return;
  interstitial?.ad.destroy();

  const ad = InterstitialAd.createForAdRequest(INTERSTITIAL_UNIT_ID, FASHION);
  const slot = { ad, loadedAt: 0 };
  interstitial = slot;
  const discard = () => {
    ad.destroy();
    if (interstitial === slot) interstitial = null;
  };
  ad.addAdEventListener(AdEventType.LOADED, () => {
    slot.loadedAt = Date.now();
  });
  ad.addAdEventListener(AdEventType.OPENED, () => {
    store.dispatch(interstitialShown(Date.now()));
  });
  ad.addAdEventListener(AdEventType.CLOSED, () => {
    discard();
    preloadInterstitial();
  });
  // No retry here: the next completed action asks again.
  ad.addAdEventListener(AdEventType.ERROR, err => {
    logAdError(err, 'ads/interstitial');
    discard();
  });
  ad.load();
}

/** The profile is checked too: it knows about an upgrade before /ads/status does. */
export function selectShowAds(state: RootState): boolean {
  const profile = state.profile.data;
  return !!state.ads.status?.showAds && !!profile && (!profile.plan || profile.plan === 'free');
}

/**
 * Call it once a free action has succeeded and its screen is closing. Every
 * second one (at most) is followed by a full-screen ad.
 *
 * @param paidAs The tarifario action it was charged as, if any. Whoever has
 *   just spent gems sees no ad, unless a promotion made it free.
 */
export function adBreak(paidAs?: ActionKey): void {
  if (!selectShowAds(store.getState())) return;
  if (paidAs && costOf(paidAs) > 0) return;
  store.dispatch(freeActionCompleted());

  const { status, history } = store.getState().ads;
  if (!status || !canShowInterstitial(history, status.interstitial, Date.now())) return;
  if (!interstitial?.loadedAt || !isFresh(interstitial.loadedAt)) {
    preloadInterstitial();
    return;
  }

  const { ad } = interstitial;
  setTimeout(() => {
    if (AppState.currentState !== 'active' || interstitial?.ad !== ad || !ad.loaded) return;
    ad.show().catch(err => logAdError(err, 'ads/interstitialShow'));
  }, BREAK_DELAY_MS);
}

// ─── Rewarded ─────────────────────────────────────────────────────────────────

const REWARDED_LOAD_TIMEOUT_MS = 20_000;
const CREDIT_POLL_MS = 2000;
const CREDIT_POLLS = 8;

interface RewardedSlot {
  ad: RewardedAd;
  userId: string;
  nonce: string;
  loadedAt: number;
  ready: Promise<boolean>;
}
let rewarded: RewardedSlot | null = null;

function discardRewarded(slot: RewardedSlot): void {
  slot.ad.destroy();
  if (rewarded === slot) rewarded = null;
}

/**
 * Has an ad ready for this user; false when there is none to show. The user id
 * and nonce travel to Google and come back to zena in the signed callback that
 * pays the gems.
 */
export async function loadRewardedAd(userId: string): Promise<boolean> {
  if (!REWARDED_UNIT_ID || !(await startAds())) return false;
  if (rewarded && rewarded.userId === userId && (!rewarded.loadedAt || isFresh(rewarded.loadedAt))) {
    return rewarded.ready;
  }
  if (rewarded) discardRewarded(rewarded);

  const nonce = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const ad = RewardedAd.createForAdRequest(REWARDED_UNIT_ID, {
    ...FASHION,
    serverSideVerificationOptions: { userId, customData: nonce },
  });
  const slot: RewardedSlot = { ad, userId, nonce, loadedAt: 0, ready: Promise.resolve(false) };
  slot.ready = new Promise<boolean>(resolve => {
    const fail = () => {
      if (slot.loadedAt) return;
      discardRewarded(slot);
      resolve(false);
    };
    const timeout = setTimeout(fail, REWARDED_LOAD_TIMEOUT_MS);
    ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
      clearTimeout(timeout);
      slot.loadedAt = Date.now();
      resolve(true);
    });
    ad.addAdEventListener(AdEventType.ERROR, err => {
      clearTimeout(timeout);
      logAdError(err, 'ads/rewarded');
      fail();
    });
  });
  rewarded = slot;
  ad.load();
  return slot.ready;
}

/** `null` = closed before the end (no reward); otherwise the nonce to ask about. */
export function playRewardedAd(): Promise<string | null> {
  const slot = rewarded;
  if (!slot?.loadedAt) return Promise.reject(new Error('No rewarded ad loaded'));

  return new Promise((resolve, reject) => {
    let earned = false;
    slot.ad.addAdEventListener(AdEventType.OPENED, () => {
      store.dispatch(rewardedShown(Date.now()));
    });
    slot.ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
      earned = true;
    });
    slot.ad.addAdEventListener(AdEventType.CLOSED, () => {
      store.dispatch(rewardedShown(Date.now()));
      discardRewarded(slot);
      resolve(earned ? slot.nonce : null);
    });
    const fail = (err: unknown) => {
      logAdError(err, 'ads/rewardedShow');
      discardRewarded(slot);
      reject(err);
    };
    slot.ad.addAdEventListener(AdEventType.ERROR, fail);
    slot.ad.show().catch(fail);
  });
}

const wait = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); });

/**
 * Waits for zena to receive Google's callback, a few seconds after the ad.
 * False if it hasn't arrived yet: the gems will still be credited later.
 */
export async function waitForAdReward(nonce: string): Promise<boolean> {
  for (let i = 0; i < CREDIT_POLLS; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await wait(CREDIT_POLL_MS);
    // A failed poll is already logged by the API client; the next one may work.
    // eslint-disable-next-line no-await-in-loop
    const status = await fetchAdsStatus(nonce).catch(() => null);
    if (status?.credited) {
      store.dispatch(setAdsStatus(status));
      store.dispatch(loadProfile());
      return true;
    }
  }
  store.dispatch(loadAdsStatus());
  return false;
}

// ─── Privacy options ──────────────────────────────────────────────────────────

/** Where the law requires it (e.g. EEA), consent must be editable from the app. */
export async function adPrivacyOptionsRequired(): Promise<boolean> {
  const info = await AdsConsent.getConsentInfo();
  return info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
}

export async function showAdPrivacyOptions(): Promise<void> {
  await AdsConsent.showPrivacyOptionsForm();
}
