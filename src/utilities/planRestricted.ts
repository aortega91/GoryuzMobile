/**
 * planRestricted.ts — one upgrade invitation for every action the plan
 * doesn't include (zena `src/lib/planRestricted.ts`).
 *
 * The middleware refuses such a call with
 *   403 { error: "Plan restricted", code: "plan_restricted", action, requiredPlan }
 * where `requiredPlan` is the id of the cheapest plan that includes the action
 * ("standard" | "vip") or null. `apiRequest` calls
 * `notifyPlanRestrictedFromResponse` on every 403, so the global UpgradeHost
 * (mounted once in Home) opens the invitation with that plan's name from the
 * tarifario. Screens that catch the error must not show the raw "Plan
 * restricted" on top: `if (!isHandledByBridge(err)) setError(…)`.
 *
 * Locked buttons (the user hasn't called the API yet) open the same modal with
 * `requestUpgrade({ action })`.
 */

export interface UpgradeRequest {
  /** Tarifario key (ActionKey) that was refused. */
  action?: string;
  /** Cheapest plan id that includes it, when known. */
  requiredPlan?: string | null;
}

type Listener = (request: UpgradeRequest) => void;
const listeners = new Set<Listener>();

export function requestUpgrade(request: UpgradeRequest = {}): void {
  listeners.forEach(l => l(request));
}

export function subscribeUpgrade(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Duck-typed on ApiError (status + parsed body) so this file doesn't import the client back. */
export function isPlanRestrictedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const { status, body } = err as { status?: unknown; body?: { code?: unknown } };
  return status === 403 && body?.code === 'plan_restricted';
}

/** Called by `apiRequest` for every 403; ignores 403s that aren't a plan gate. */
export function notifyPlanRestrictedFromResponse(body: unknown): void {
  const b = (body ?? {}) as { code?: unknown; action?: unknown; requiredPlan?: unknown };
  if (b.code !== 'plan_restricted') return;
  requestUpgrade({
    action: typeof b.action === 'string' ? b.action : undefined,
    requiredPlan: typeof b.requiredPlan === 'string' ? b.requiredPlan : null,
  });
}
