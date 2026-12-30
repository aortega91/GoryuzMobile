/**
 * pricing.ts — the tarifario, read once from `GET /pricing` and shared.
 *
 * zena's rule: prices, plan names and permissions are data edited in the
 * backoffice, never constants in the app. `/pricing` answers
 *   { actions: { [key]: gems },          // already promoted for this user; 0 = free
 *     promotions: [...],
 *     plans: [{ id, name, blocked: [keys], ... }],
 *     packs: [...] }
 * The cheapest plan for an action is the first of free → standard → vip whose
 * `blocked` doesn't list it (zena `requiredPlanFor`).
 *
 * Until the first answer arrives (or if it fails) the app uses `FALLBACK_*`:
 * the code defaults of zena's `GEM_COSTS`, the same values the server itself
 * falls back to when its table is empty. They are only a placeholder — the
 * store is refreshed on launch and every time a screen that shows a price
 * mounts (at most once a minute).
 */

import { useEffect, useState } from 'react';
import auth from '@react-native-firebase/auth';

import { apiGet } from '@api/client';

export type PlanId = 'free' | 'standard' | 'vip';
export type PaidPlanId = Exclude<PlanId, 'free'>;

/** zena `ActionKey` (the ones the app shows or gates). */
export type ActionKey =
  | 'scanItem'
  | 'addItem'
  | 'regenerateItem'
  | 'generateAvatar'
  | 'generateFaceAvatar'
  | 'combineOutfit'
  | 'outfitIdea'
  | 'autoAssign'
  | 'mixLook'
  | 'completeMix'
  | 'completeOutfit'
  | 'chat'
  | 'chatVisionary'
  | 'colorimetry'
  | 'colorDrape'
  | 'garmentCompatibility'
  | 'suggestColors'
  | 'haircut'
  | 'makeup'
  | 'nails'
  | 'techSheet';

export interface PricingPlan {
  id: string;
  name: string;
  blocked: string[];
  monthlyGems?: number;
  isPublic?: boolean;
}

export interface PricingResponse {
  actions?: Record<string, number>;
  plans?: PricingPlan[];
  promotions?: unknown[];
}

const PLAN_ORDER: PlanId[] = ['free', 'standard', 'vip'];

/** zena `GEM_COSTS` code defaults — placeholder until `/pricing` answers. */
const FALLBACK_COSTS: Record<ActionKey, number> = {
  scanItem: 0,
  addItem: 5,
  regenerateItem: 5,
  generateAvatar: 10,
  generateFaceAvatar: 10,
  combineOutfit: 15,
  outfitIdea: 10,
  autoAssign: 5,
  mixLook: 20,
  completeMix: 3,
  completeOutfit: 3,
  chat: 1,
  chatVisionary: 10,
  colorimetry: 15,
  colorDrape: 3,
  garmentCompatibility: 3,
  suggestColors: 3,
  haircut: 15,
  makeup: 15,
  nails: 15,
  techSheet: 3,
};

/**
 * The approved permission matrix — used until `/pricing` answers, so a slow
 * network never unlocks a paid feature in the UI (the server still answers
 * 403 `plan_restricted` either way).
 */
const FALLBACK_BLOCKED: Record<PlanId, string[]> = {
  free: ['outfitIdea', 'autoAssign', 'chatVisionary', 'haircut', 'makeup', 'nails'],
  standard: ['autoAssign', 'chatVisionary'],
  vip: [],
};

// ─── Store ────────────────────────────────────────────────────────────────────

const TTL_MS = 60_000;

let current: PricingResponse | null = null;
let fetchedAt = 0;
let inFlight: Promise<void> | null = null;
const listeners = new Set<() => void>();

/** Fetches `/pricing` unless it was fetched less than a minute ago. */
export function refreshPricing(force = false): Promise<void> {
  if (inFlight) return inFlight;
  if (!force && current && Date.now() - fetchedAt < TTL_MS) return Promise.resolve();
  inFlight = apiGet<PricingResponse>('/pricing')
    .then(data => {
      current = data;
      fetchedAt = Date.now();
      listeners.forEach(l => l());
    })
    .catch(() => {
      // Keep the last tarifario (or the fallback): pricing is never fatal.
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Drop the cached tarifario, so the next user doesn't see this one's promotions. */
export function resetPricing(): void {
  current = null;
  fetchedAt = 0;
}

// Prices are per user (promotions by segment): forget them when the account changes.
let lastUid: string | null | undefined;
auth().onAuthStateChanged(user => {
  const uid = user?.uid ?? null;
  if (lastUid !== undefined && uid !== lastUid) resetPricing();
  lastUid = uid;
});

// ─── Pure readers (usable outside React) ──────────────────────────────────────

export function costOf(action: ActionKey): number {
  const v = current?.actions?.[action];
  return typeof v === 'number' && Number.isFinite(v) ? v : FALLBACK_COSTS[action];
}

function blockedOf(plan: string): string[] {
  const p = current?.plans?.find(x => x.id === plan);
  return p?.blocked ?? FALLBACK_BLOCKED[plan as PlanId] ?? [];
}

export function allowedFor(plan: string, action: ActionKey): boolean {
  return !blockedOf(plan).includes(action);
}

/** Cheapest plan that includes the action, or null if none does. */
export function requiredPlanFor(action: ActionKey): PlanId | null {
  return PLAN_ORDER.find(p => allowedFor(p, action)) ?? null;
}

/** The plan's visible name from the backoffice; null until known. */
export function planNameOf(plan: string | null | undefined): string | null {
  if (!plan) return null;
  return current?.plans?.find(p => p.id === plan)?.name ?? null;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export interface Pricing {
  loaded: boolean;
  cost: (action: ActionKey) => number;
  allowedFor: (plan: string, action: ActionKey) => boolean;
  requiredPlanFor: (action: ActionKey) => PlanId | null;
  planName: (plan: string | null | undefined) => string | null;
}

/** Re-renders when the tarifario arrives; refreshes it on mount (TTL 60 s). */
export function usePricing(): Pricing {
  const [, setTick] = useState(0);
  useEffect(() => {
    const listener = () => setTick(n => n + 1);
    listeners.add(listener);
    refreshPricing();
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return {
    loaded: current !== null,
    cost: costOf,
    allowedFor,
    requiredPlanFor,
    planName: planNameOf,
  };
}

/** "Gratis" for 0, the number otherwise — zena `GemCost`. */
export function gemLabel(cost: number, t: (key: string) => string): string {
  return cost === 0 ? t('gems.free') : String(cost);
}
