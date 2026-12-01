import {
  isCurrentMonth,
  monthEarnings,
  tierBonusStatusKey,
  upcomingRetention,
} from '@features/circle/circleRules';
import { AmbassadorMonth, AmbassadorRules, ReferredUserView } from '@features/circle/types';

const month = (over: Partial<AmbassadorMonth> = {}): AmbassadorMonth => ({
  month: '2026-12',
  visits: 0,
  registrations: 0,
  newSubscribers: 0,
  commissionCents: 1000,
  currency: 'mxn',
  tier: null,
  nextTier: null,
  tierBonusCents: 0,
  tierBonusEarned: false,
  tasks: [],
  tasksMet: false,
  closed: false,
  retentionCents: 500,
  ...over,
});

const tier = { threshold: 5, firstPaymentPercent: 100 };

describe('tierBonusStatusKey', () => {
  it('follows zena: earned > lost (closed) > on track (tasks met) > needs tasks', () => {
    expect(tierBonusStatusKey(month({ tierBonusEarned: true, closed: true }))).toBe('circle.bonusEarned');
    expect(tierBonusStatusKey(month({ closed: true, tasksMet: true }))).toBe('circle.bonusLost');
    expect(tierBonusStatusKey(month({ tasksMet: true }))).toBe('circle.bonusOnTrack');
    expect(tierBonusStatusKey(month())).toBe('circle.bonusNeedsTasks');
  });
});

describe('monthEarnings', () => {
  it('counts an earned tier bonus', () => {
    expect(monthEarnings(month({ tier, tierBonusCents: 3000, tierBonusEarned: true, closed: true })))
      .toEqual({ tierCents: 3000, totalCents: 4500 });
  });

  it('counts the open month bonus only while tasks are met', () => {
    expect(monthEarnings(month({ tier, tierBonusCents: 3000, tasksMet: true })).tierCents).toBe(3000);
    expect(monthEarnings(month({ tier, tierBonusCents: 3000, tasksMet: false })).tierCents).toBe(0);
  });

  it('drops a closed month bonus that was not earned', () => {
    expect(monthEarnings(month({ tier, tierBonusCents: 3000, tasksMet: true, closed: true })))
      .toEqual({ tierCents: 0, totalCents: 1500 });
  });
});

describe('upcomingRetention', () => {
  const rules = { retentionBonusMonth: 7 } as AmbassadorRules;
  const user = (over: Partial<ReferredUserView>): ReferredUserView => ({
    alias: 'Ana R.',
    plan: 'pro',
    active: true,
    registeredAt: null,
    joinMonth: '2026-06',
    tenureMonths: 5,
    commissionCents: 0,
    currency: 'mxn',
    ...over,
  });

  it('counts active payers in the two months before the bonus month', () => {
    const users = [
      user({ tenureMonths: 5 }),
      user({ tenureMonths: 6 }),
      user({ tenureMonths: 7 }),
      user({ tenureMonths: 4 }),
      user({ tenureMonths: 6, active: false }),
      user({ tenureMonths: 6, joinMonth: null }),
    ];
    expect(upcomingRetention(users, rules)).toBe(2);
  });
});

describe('isCurrentMonth', () => {
  it('is the newest month while it is open', () => {
    const months = [month({ month: '2026-12' }), month({ month: '2026-11', closed: true })];
    expect(isCurrentMonth(months[0], months)).toBe(true);
    expect(isCurrentMonth(months[1], months)).toBe(false);
    expect(isCurrentMonth(month({ month: '2026-12', closed: true }), months)).toBe(false);
  });
});
