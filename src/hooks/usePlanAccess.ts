/**
 * usePlanAccess.ts
 *
 * What the signed-in user's plan includes, from zena's tarifario. A blocked
 * action is never hidden: the UI shows it locked and offers the cheapest plan
 * that includes it (zena `ActionGate` + `requiredPlanFor`).
 */

import { useCallback, useMemo } from 'react';
import { useSelector } from 'react-redux';

import useRequest from '@hooks/useRequest';
import { RootState } from '@utilities/store';
import {
  DEFAULT_BLOCKED,
  GatedAction,
  PlanId,
  fetchPricing,
} from '@features/home/api/pricingApi';

const PLAN_ORDER: PlanId[] = ['free', 'standard', 'vip'];

export interface PlanAccess {
  /** `free` until the profile has loaded */
  plan: PlanId;
  isAllowed: (action: GatedAction) => boolean;
  /** Cheapest plan that includes the action — what the upgrade modal offers */
  requiredPlan: (action: GatedAction) => Exclude<PlanId, 'free'>;
}

function usePlanAccess(): PlanAccess {
  const rawPlan = useSelector((state: RootState) => state.profile?.data?.plan);
  const plan: PlanId = rawPlan === 'standard' || rawPlan === 'vip' ? rawPlan : 'free';
  const { data } = useRequest(fetchPricing);

  const blocked = useMemo(() => {
    const map: Record<string, string[]> = { ...DEFAULT_BLOCKED };
    data?.plans?.forEach(p => {
      map[p.id] = p.blocked ?? [];
    });
    return map;
  }, [data]);

  const allowedFor = useCallback(
    (planId: PlanId, action: GatedAction) => !blocked[planId]?.includes(action),
    [blocked],
  );

  const isAllowed = useCallback((action: GatedAction) => allowedFor(plan, action), [allowedFor, plan]);

  const requiredPlan = useCallback(
    (action: GatedAction) => {
      const found = PLAN_ORDER.find(p => p !== 'free' && allowedFor(p, action));
      return (found ?? 'vip') as Exclude<PlanId, 'free'>;
    },
    [allowedFor],
  );

  return { plan, isAllowed, requiredPlan };
}

export default usePlanAccess;
