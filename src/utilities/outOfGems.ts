/**
 * outOfGems.ts — one "Te faltan gemas" notice for every paid action (zena
 * `planRestricted.ts` bridge, commit 53884f8).
 *
 * The middleware answers a paid route the user can't afford with
 *   402 { error: "Insufficient tokens", code: "insufficient_gems",
 *         action, cost, balance }
 * and the bulk closet upload with `{ required, available }`. `apiRequest`
 * calls `notifyOutOfGemsFromResponse` on every 402, so the global
 * OutOfGemsModal (mounted once in Home) opens with the action, its price and
 * the balance. Screens that catch the error must not show their own message on
 * top: `if (!isHandledByBridge(err)) setError(…)`.
 */

import { isPlanRestrictedError } from './planRestricted';

export interface OutOfGemsDetail {
  /** Tarifario key (ActionKey), e.g. "colorimetry". */
  action?: string;
  /** Price already promoted and multiplied by units. */
  cost?: number;
  /** null when the server couldn't read it. */
  balance?: number | null;
}

type Listener = (detail: OutOfGemsDetail | null) => void;
const listeners = new Set<Listener>();

/** Opens the out-of-gems modal. Without a detail it keeps the one a 402 just set. */
export function requestBuyGems(detail?: OutOfGemsDetail): void {
  listeners.forEach(l => l(detail ?? null));
}

export function subscribeOutOfGems(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const num = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;

/** Reads both 402 shapes: the middleware's and the bulk upload's. */
export function outOfGemsDetailOf(body: unknown): OutOfGemsDetail {
  const b = (body ?? {}) as Record<string, unknown>;
  return {
    action: typeof b.action === 'string' ? b.action : undefined,
    cost: num(b.cost) ?? num(b.required),
    balance: b.balance === null ? null : num(b.balance) ?? num(b.available),
  };
}

/** Called by `apiRequest` for every 402. */
export function notifyOutOfGemsFromResponse(body: unknown): void {
  requestBuyGems(outOfGemsDetailOf(body));
}

/** Duck-typed on ApiError (status + parsed body) so this file doesn't import the client back. */
export function isOutOfGemsError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const { status, body } = err as { status?: unknown; body?: { error?: unknown; code?: unknown } };
  return status === 402 || body?.code === 'insufficient_gems' || body?.error === 'Insufficient tokens';
}

/**
 * A global modal already told the user — "Te faltan gemas" (402) or the
 * upgrade invitation (403 plan_restricted): don't add an error underneath.
 */
export function isHandledByBridge(err: unknown): boolean {
  return isOutOfGemsError(err) || isPlanRestrictedError(err);
}
