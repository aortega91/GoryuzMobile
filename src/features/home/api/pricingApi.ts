/**
 * pricingApi.ts — Home feature API (shared: plan permissions)
 *
 * zena's tarifario decides which actions each plan includes (backoffice →
 * Permisos). The app reads it from `/pricing` instead of hard-coding plans, so
 * a change in the backoffice reaches the app without a new release.
 *
 * Mirrors zena `src/pages/api/pricing.ts` (only the fields the app uses).
 */

import { apiGet } from '@api/client';

export type PlanId = 'free' | 'standard' | 'vip';

/** Action keys the app checks before opening a feature (zena `ActionKey`). */
export type GatedAction =
  | 'outfitIdea'
  | 'autoAssign'
  | 'chatVisionary'
  | 'haircut'
  | 'makeup'
  | 'nails'
  | 'generateAvatar'
  | 'combineOutfit';

export interface PricingPlan {
  id: string;
  name: string;
  blocked: string[];
}

export interface PricingResponse {
  plans: PricingPlan[];
}

/**
 * The approved matrix (tarifario of 11 Dec 2026), used until `/pricing`
 * answers or if it fails — so a slow network never unlocks a paid feature in
 * the UI (the server still answers 403 `plan_restricted` either way).
 */
export const DEFAULT_BLOCKED: Record<PlanId, GatedAction[]> = {
  free: ['outfitIdea', 'autoAssign', 'chatVisionary', 'haircut', 'makeup', 'nails'],
  standard: ['autoAssign', 'chatVisionary'],
  vip: [],
};

export function fetchPricing(): Promise<PricingResponse> {
  return apiGet<PricingResponse>('/pricing');
}
