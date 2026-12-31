/**
 * adsApi.ts — Ads feature API
 *
 * GET /ads/status: whether this user sees ads, how often, and how many
 * rewarded ads they have left. The numbers live in zena
 * (`src/constants/ads.ts`), so tuning them needs no app release.
 */

import { ApiError, apiGet } from '@api/client';

export interface InterstitialConfig {
  everyActions: number;
  minSecondsBetween: number;
  dailyMax: number;
}

export interface AdsStatus {
  /** Free plan only. */
  showAds: boolean;
  interstitial: InterstitialConfig;
  rewarded: {
    enabled: boolean;
    /** Gems per ad watched to the end. */
    gems: number;
    limit: number;
    remaining: number;
    /** ISO date the next one frees up, when none are left. */
    nextAvailableAt: string | null;
  };
  /** Only when asked with a nonce: that ad's gems are already in the balance. */
  credited?: boolean;
}

/** Null on a server that doesn't have the endpoint yet: the app then shows no ads. */
export async function fetchAdsStatus(nonce?: string): Promise<AdsStatus | null> {
  const query = nonce ? `?nonce=${encodeURIComponent(nonce)}` : '';
  try {
    return await apiGet<AdsStatus>(`/ads/status${query}`, { quietStatuses: [404] });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}
