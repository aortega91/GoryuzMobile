import { canShowInterstitial, dayKey, EMPTY_AD_HISTORY } from '../../src/features/ads/adPolicy';

const CONFIG = { everyActions: 2, minSecondsBetween: 120, dailyMax: 3 };
const NOW = new Date(2026, 11, 31, 12, 0, 0).getTime();
const history = (patch = {}) => ({ ...EMPTY_AD_HISTORY, actionsSinceAd: 2, ...patch });

describe('canShowInterstitial', () => {
  it('waits for the second completed action', () => {
    expect(canShowInterstitial(history({ actionsSinceAd: 1 }), CONFIG, NOW)).toBe(false);
    expect(canShowInterstitial(history(), CONFIG, NOW)).toBe(true);
  });

  it('never goes below two actions per ad, whatever the server says', () => {
    expect(canShowInterstitial(history({ actionsSinceAd: 1 }), { ...CONFIG, everyActions: 1 }, NOW)).toBe(false);
  });

  it('keeps the gap since the last ad', () => {
    expect(canShowInterstitial(history({ lastAdAt: NOW - 119_000 }), CONFIG, NOW)).toBe(false);
    expect(canShowInterstitial(history({ lastAdAt: NOW - 120_000 }), CONFIG, NOW)).toBe(true);
  });

  it('is not blocked by a clock moved back', () => {
    expect(canShowInterstitial(history({ lastAdAt: NOW + 86_400_000 }), CONFIG, NOW)).toBe(true);
  });

  it('stops at the daily limit and starts over the next day', () => {
    const full = history({ day: dayKey(NOW), shownToday: 3 });
    expect(canShowInterstitial(full, CONFIG, NOW)).toBe(false);
    expect(canShowInterstitial(full, CONFIG, NOW + 24 * 3600 * 1000)).toBe(true);
  });
});
