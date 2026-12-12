/**
 * onboardingApi.ts — Home feature API
 *
 * The "first steps" checklist shown on Inicio. The server derives every task
 * from the user's real data (see zena `src/lib/server/onboarding.ts`), so the
 * client never marks anything done: it just asks again.
 *
 * Mirrors zena `src/services/api/onboarding.ts`:
 *   GET  /onboarding → OnboardingStatus
 *   POST /onboarding → claims the one-off gem reward once all tasks are done
 */

import { apiGet, apiPost } from '@api/client';

// ─── Types ────────────────────────────────────────────────────────────────────

/** Same order zena renders them in (`ONBOARDING_TASK_KEYS`). */
export const ONBOARDING_TASK_KEYS = [
  'firstItem',
  'firstOutfit',
  'avatar',
  'stylePrompt',
  'colorimetry',
  'firstTrip',
  'scheduleOutfit',
  'secondLife',
  'friend',
  'message',
  // Without the Agenda, zena swaps firstTrip / scheduleOutfit for these two.
  'fiveItems',
  'chatStylist',
] as const;

export type OnboardingTaskKey = (typeof ONBOARDING_TASK_KEYS)[number];

export interface OnboardingStatus {
  /**
   * The ten tasks of this user, in order. Which ten depends on the plan (zena
   * `onboardingTaskKeysFor`): render this list, not ONBOARDING_TASK_KEYS.
   * Absent on servers older than the new Inicio.
   */
  taskKeys?: OnboardingTaskKey[];
  /** Done or not, for the keys in `taskKeys`. */
  tasks: Partial<Record<OnboardingTaskKey, boolean>>;
  completedCount: number;
  totalCount: number;
  allCompleted: boolean;
  rewardClaimed: boolean;
  rewardGems: number;
}

export interface ClaimOnboardingRewardResult {
  success: true;
  rewardGems: number;
  tokens: number;
  status: OnboardingStatus;
}

/** The original ten, for a server that doesn't send `taskKeys` yet. */
const LEGACY_TASK_KEYS = ONBOARDING_TASK_KEYS.slice(0, 10);

/** The tasks to show for this status. */
export function taskKeysOf(status: OnboardingStatus): OnboardingTaskKey[] {
  return status.taskKeys?.length ? status.taskKeys : LEGACY_TASK_KEYS;
}

// ─── API calls ────────────────────────────────────────────────────────────────

export function fetchOnboardingStatus(): Promise<OnboardingStatus> {
  return apiGet<OnboardingStatus>('/onboarding');
}

/**
 * The client sends nothing: the server re-evaluates the tasks and guards
 * against a double credit (409 if already claimed, 400 if not complete).
 */
export function claimOnboardingReward(): Promise<ClaimOnboardingRewardResult> {
  return apiPost<ClaimOnboardingRewardResult>('/onboarding', {});
}
