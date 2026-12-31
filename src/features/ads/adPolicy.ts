/**
 * adPolicy.ts — when a full-screen ad may follow a completed action. Pure, so
 * the rules are unit-tested without the SDK.
 */

import type { InterstitialConfig } from './api/adsApi';

export interface AdHistory {
  /** Free actions completed since the last full-screen ad. */
  actionsSinceAd: number;
  /** Epoch ms of the last ad of any kind; 0 = never. */
  lastAdAt: number;
  /** Local day `shownToday` belongs to. */
  day: string;
  shownToday: number;
}

export const EMPTY_AD_HISTORY: AdHistory = { actionsSinceAd: 0, lastAdAt: 0, day: '', shownToday: 0 };

/**
 * AdMob forbids more than one interstitial per two user actions
 * (https://support.google.com/admob/answer/6201362), whatever the server says.
 */
const MIN_ACTIONS_PER_AD = 2;

export function dayKey(now: number): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function canShowInterstitial(history: AdHistory, config: InterstitialConfig, now: number): boolean {
  if (history.actionsSinceAd < Math.max(MIN_ACTIONS_PER_AD, config.everyActions)) return false;
  const elapsed = now - history.lastAdAt;
  // A negative gap means the phone's clock was moved back: don't block on it.
  if (elapsed >= 0 && elapsed < config.minSecondsBetween * 1000) return false;
  return history.day !== dayKey(now) || history.shownToday < config.dailyMax;
}
