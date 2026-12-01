/**
 * Pure helpers for Agenda's "Auto-asignar" — mirrors zena
 * `src/components/agenda/AutoAssignSheet.tsx` (preview @65f4a70).
 */
import { ApiError } from '@api/client';
import { addDays, fromDateKey, toDateKey } from './dates';
import { ScheduleOutfit } from './types';

/** Same cap the zena middleware charges (`MAX_AUTO_ASSIGN_DAYS`). */
export const MAX_AUTO_ASSIGN_DAYS = 14;
export const QUICK_DAY_COUNTS = [3, 5, 7] as const;
export const DEFAULT_DAY_COUNT = 3;
/** zena `GEM_COSTS.autoAssign` seed: charged per requested day. */
export const AUTO_ASSIGN_GEM_COST = 5;
export const MOTIVE_MAX_LENGTH = 500;

/** zena `WEARABLE_KINDS`: beauty designs are not a look you can wear. */
const WEARABLE_KINDS = ['outfit', 'capsule', 'mix'];

export function wearableOutfits(outfits: ScheduleOutfit[]): ScheduleOutfit[] {
  return outfits.filter(o => WEARABLE_KINDS.includes(o.kind ?? 'outfit'));
}

/** The first day offered: the Agenda's current day, never before today. */
export function initialStartKey(currentDate: Date, todayKey: string): string {
  const key = toDateKey(currentDate);
  return key < todayKey ? todayKey : key;
}

export function rangeKeys(startKey: string, dayCount: number): string[] {
  const start = fromDateKey(startKey);
  return Array.from({ length: dayCount }, (_, i) => toDateKey(addDays(start, i)));
}

/**
 * Days that already hold the per-day cap are neither requested nor charged.
 * Returns the days to send and how many were skipped for being full.
 */
export function splitEligibleDays(
  days: string[],
  eventsOn: (dateKey: string) => number,
  maxPerDay: number,
): { eligible: string[]; fullCount: number } {
  const eligible = days.filter(key => eventsOn(key) < maxPerDay);
  return { eligible, fullCount: days.length - eligible.length };
}

export type AutoAssignErrorKind = 'insufficient' | 'noOutfits' | 'other';

/**
 * zena's errors: 402 "Insufficient tokens" and 409 when nothing wearable is
 * saved (refunded) get their own text; any other server message is shown as
 * is, like zena. 403 `plan_restricted` (English, machine-readable) falls back
 * to the generic text — the Agenda is VIP-locked before it can happen.
 */
export function classifyAutoAssignError(err: unknown): {
  kind: AutoAssignErrorKind;
  message?: string;
} {
  if (!(err instanceof ApiError)) return { kind: 'other' };
  const body = err.body as { error?: string; code?: string } | undefined;
  if (err.status === 402 || body?.error === 'Insufficient tokens') return { kind: 'insufficient' };
  if (err.status === 409) return { kind: 'noOutfits' };
  if (body?.code) return { kind: 'other' };
  return { kind: 'other', message: body?.error || undefined };
}
