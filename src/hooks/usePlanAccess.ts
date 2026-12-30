/**
 * usePlanAccess.ts
 *
 * What the signed-in user's plan includes, from zena's tarifario
 * (`@utilities/pricing`). A blocked action is never hidden: the UI shows it
 * locked and offers the cheapest plan that includes it (zena `ActionGate` +
 * `requiredPlanFor`). Never decide with `plan === 'vip'`.
 */

import { useCallback } from 'react';
import { useSelector } from 'react-redux';

import { RootState } from '@utilities/store';
import { ActionKey, PaidPlanId, PlanId, usePricing } from '@utilities/pricing';

export type GatedAction = ActionKey;

export interface PlanAccess {
  /** `free` until the profile has loaded */
  plan: PlanId;
  isAllowed: (action: ActionKey) => boolean;
  /** Cheapest paid plan that includes the action — what the upgrade modal offers */
  requiredPlan: (action: ActionKey) => PaidPlanId | null;
}

function usePlanAccess(): PlanAccess {
  const rawPlan = useSelector((state: RootState) => state.profile?.data?.plan);
  const plan: PlanId = rawPlan === 'standard' || rawPlan === 'vip' ? rawPlan : 'free';
  const pricing = usePricing();

  const isAllowed = useCallback(
    (action: ActionKey) => pricing.allowedFor(plan, action),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plan, pricing.loaded],
  );

  const requiredPlan = useCallback(
    (action: ActionKey) => {
      const found = pricing.requiredPlanFor(action);
      return found && found !== 'free' ? found : null;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pricing.loaded],
  );

  return { plan, isAllowed, requiredPlan };
}

export default usePlanAccess;
