import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import useCircleTheme from '@hooks/useCircleTheme';
import { capitalize } from '@features/schedule/dates';
import { planNameOf, usePricing } from '@utilities/pricing';
import { AmbassadorSelf } from '../types';
import { Section, useCircleFormat } from './CirclePieces';

const KNOWN_PLANS = ['free', 'standard', 'vip', 'test100', 'test200'];

/**
 * Usuarios — zena `UsersTab`: active/total, and each referred user as first
 * name + last initial, their plan, since when and in which month, and the
 * commission they brought. Never contact data: the users are GORYUZ's.
 */
function UsersTab({ data }: { data: AmbassadorSelf }) {
  const { t, money, month, date } = useCircleFormat();
  const c = useCircleTheme().circle;

  usePricing(); // re-render when the plan names arrive
  const planName = (plan: string | null) => {
    const fromTarifario = planNameOf(plan);
    if (fromTarifario) return fromTarifario;
    if (plan && KNOWN_PLANS.includes(plan)) return t(`circle.plans.${plan}`);
    return plan || '—';
  };

  return (
    <Section
      title={t('circle.tabUsers')}
      action={
        <Text testID="circle.users.count" style={[styles.count, { color: c.textSecondary }]}>
          {data.totals.activeSubscribers}/{data.totals.subscribers}
        </Text>
      }
    >
      {data.users.length === 0 ? (
        <Text testID="circle.users.empty" style={[styles.empty, { color: c.textSecondary }]}>{t('circle.subscribersEmpty')}</Text>
      ) : (
        data.users.map((user, index) => (
          <View
            // The view carries no id (only an alias), as in zena.
            // eslint-disable-next-line react/no-array-index-key
            key={index}
            testID="circle.user"
            style={[
              styles.row,
              index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.divider },
            ]}
          >
            <View style={[styles.avatar, { backgroundColor: c.accentSoftBackground }]}>
              <Text style={[styles.avatarText, { color: c.accentSoftText }]}>
                {user.alias.charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={styles.texts}>
              <Text style={[styles.alias, { color: c.textPrimary }]} numberOfLines={1}>
                {user.alias}
                {!!user.joinMonth && (
                  <Text style={[styles.plan, { color: c.textSecondary }]}> · {planName(user.plan)}</Text>
                )}
              </Text>
              <Text style={[styles.meta, { color: c.textSecondary }]} numberOfLines={2}>
                {user.joinMonth
                  ? `${capitalize(t('circle.since', { month: month(user.joinMonth) }))} · ${t('circle.tenure', {
                      count: user.tenureMonths,
                    })}`
                  : t('circle.registeredNoPlan', { date: date(user.registeredAt) })}
              </Text>
            </View>
            {!!user.joinMonth && (
              <View style={styles.right}>
                <Text style={[styles.commission, { color: c.textPrimary }]}>
                  {money(user.commissionCents, user.currency)}
                </Text>
                <Text style={[styles.state, { color: user.active ? c.success.text : c.textMuted }]}>
                  {user.active ? t('circle.active') : t('circle.cancelled')}
                </Text>
              </View>
            )}
          </View>
        ))
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  count: { fontSize: 14, fontWeight: '600' },
  empty: { fontSize: 14, lineHeight: 19 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 14, fontWeight: '700' },
  texts: { flex: 1, minWidth: 0 },
  alias: { fontSize: 14, fontWeight: '600' },
  plan: { fontWeight: '400' },
  meta: { fontSize: 12, marginTop: 1 },
  right: { alignItems: 'flex-end' },
  commission: { fontSize: 14, fontWeight: '700' },
  state: { fontSize: 11, fontWeight: '600' },
});

export default UsersTab;
