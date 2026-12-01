import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import useCircleTheme from '@hooks/useCircleTheme';
import { SparklesIcon } from '@assets/icons';
import { monthEarnings, tierBonusStatusKey, upcomingRetention } from '../circleRules';
import { AmbassadorMonth, AmbassadorSelf } from '../types';
import { Section, useCircleFormat } from './CirclePieces';

/**
 * zena `MonthEarningsCard`: what the month adds up to — commission,
 * retention bonus and tier bonus (earned, or what it would be if the month
 * closed today) — and how many subscribers are close to the retention bonus.
 */
export function MonthEarningsCard({ data, month }: { data: AmbassadorSelf; month: AmbassadorMonth }) {
  const { t, money } = useCircleFormat();
  const c = useCircleTheme().circle;
  const { rules } = data;
  const { tierCents, totalCents } = monthEarnings(month);
  const upcoming = upcomingRetention(data.users, rules);

  const rows = [
    { key: 'circle.monthCommission', cents: month.commissionCents, hint: null },
    {
      key: 'circle.kindRetention',
      cents: month.retentionCents,
      hint:
        rules.retentionBonusAmount > 0
          ? t('circle.retentionHint', {
              amount: money(rules.retentionBonusAmount * 100),
              month: rules.retentionBonusMonth,
            })
          : null,
    },
    {
      key: 'circle.kindTier',
      cents: tierCents,
      hint: month.tier ? t(tierBonusStatusKey(month)) : null,
    },
  ];

  return (
    <Section title={t(month.closed ? 'circle.monthEarned' : 'circle.monthSoFar')}>
      {rows.map((row, index) => (
        <View
          key={row.key}
          style={[styles.row, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.divider }]}
        >
          <View style={styles.rowTexts}>
            <Text style={[styles.rowLabel, { color: c.textPrimary }]}>{t(row.key)}</Text>
            {!!row.hint && <Text style={[styles.rowHint, { color: c.textMuted }]}>{row.hint}</Text>}
          </View>
          <Text style={[styles.amount, { color: c.textPrimary }]}>{money(row.cents, month.currency)}</Text>
        </View>
      ))}
      <View style={[styles.totalRow, { borderTopColor: c.divider }]}>
        <Text style={[styles.totalLabel, { color: c.textPrimary }]}>{t('circle.monthTotal')}</Text>
        <Text testID="circle.monthTotal" style={[styles.total, { color: c.success.text }]}>
          {money(totalCents, month.currency)}
        </Text>
      </View>
      {!month.closed && upcoming > 0 && (
        <Text style={[styles.note, { backgroundColor: c.tileBackground, color: c.textSecondary }]}>
          {t('circle.retentionUpcoming', { count: upcoming, month: rules.retentionBonusMonth })}
        </Text>
      )}
    </Section>
  );
}

/**
 * zena `MonthBonusCard`: the month's funnel (visits → sign-ups → subscribers,
 * only subscribers count) and how far the next tier is.
 */
export function MonthBonusCard({ month }: { month: AmbassadorMonth }) {
  const { t, money } = useCircleFormat();
  const c = useCircleTheme().circle;

  const funnel = [
    { key: 'circle.funnelVisits', value: month.visits, highlight: false },
    { key: 'circle.funnelSignups', value: month.registrations, highlight: false },
    { key: 'circle.funnelSubscribers', value: month.newSubscribers, highlight: true },
  ];

  let banner: string;
  if (month.tier && !month.nextTier) banner = t('circle.tierMax');
  else if (month.tier) {
    banner = t('circle.tierReached', {
      count: month.tier.threshold,
      percent: month.tier.firstPaymentPercent,
    });
  } else if (month.nextTier) {
    banner = t('circle.tierNext', {
      missing: month.nextTier.threshold - month.newSubscribers,
      threshold: month.nextTier.threshold,
    });
  } else banner = t('circle.noTiers');

  const progress = month.nextTier
    ? Math.min(100, (month.newSubscribers / month.nextTier.threshold) * 100)
    : 0;

  return (
    <Section title={t('circle.tierTitle')}>
      {funnel.map((row, index) => (
        <View
          key={row.key}
          style={[styles.row, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.divider }]}
        >
          <Text
            style={[
              styles.rowLabel,
              styles.rowTexts,
              { color: row.highlight ? c.textPrimary : c.textSecondary },
              row.highlight && styles.bold,
            ]}
          >
            {t(row.key)}
          </Text>
          <Text
            style={[
              styles.amount,
              { color: row.highlight ? c.accentSoftText : c.textPrimary },
              row.highlight && styles.highlightValue,
            ]}
          >
            {row.value}
          </Text>
        </View>
      ))}
      <View style={[styles.banner, { backgroundColor: c.accentSoftBackground }]}>
        <View style={styles.bannerRow}>
          <SparklesIcon size={16} color={c.accentSoftText} />
          <Text style={[styles.bannerText, { color: c.accentSoftText }]}>{banner}</Text>
        </View>
        {month.nextTier && (
          <View style={[styles.track, { backgroundColor: c.sectionBackground }]}>
            <View style={[styles.fill, { width: `${progress}%`, backgroundColor: c.progressFill }]} />
          </View>
        )}
        {month.tier && (
          <Text style={[styles.bannerHint, { color: c.accentSoftText }]}>
            {money(month.tierBonusCents, month.currency)} · {t(tierBonusStatusKey(month))}
          </Text>
        )}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
  },
  rowTexts: { flexShrink: 1, minWidth: 0 },
  rowLabel: { fontSize: 14, lineHeight: 20 },
  rowHint: { fontSize: 11, lineHeight: 15 },
  bold: { fontWeight: '600' },
  amount: { fontSize: 14, lineHeight: 20, fontWeight: '700' },
  highlightValue: { fontSize: 16 },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  totalLabel: { fontSize: 14, fontWeight: '700' },
  total: { fontSize: 20, fontWeight: '900' },
  note: { marginTop: 12, fontSize: 12, lineHeight: 16, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, overflow: 'hidden' },
  banner: { marginTop: 12, borderRadius: 16, padding: 12 },
  bannerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bannerText: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  track: { marginTop: 8, height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  bannerHint: { fontSize: 12, marginTop: 8, opacity: 0.8 },
});
