import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import BottomSheet from '@components/BottomSheet';
import useCircleTheme from '@hooks/useCircleTheme';
import { ScaleIcon } from '@assets/icons';
import { AmbassadorRules } from '../types';
import { useCircleFormat } from './CirclePieces';

/** zena `RulesSheet`: "Cómo ganas" — the ambassador's own rules. */
function RulesSheet({ rules, onClose }: { rules: AmbassadorRules; onClose: () => void }) {
  const { t, money } = useCircleFormat();
  const c = useCircleTheme().circle;

  const bullets = [
    t('circle.ruleCommission', { percent: rules.commissionPercent, months: rules.commissionMonths }),
    rules.retentionBonusAmount > 0
      ? t('circle.ruleRetention', {
          amount: money(rules.retentionBonusAmount * 100),
          month: rules.retentionBonusMonth,
        })
      : null,
    rules.referralGems > 0 ? t('circle.ruleGems', { gems: rules.referralGems }) : null,
    t('circle.minPayout', { amount: money(rules.minPayout * 100) }),
  ].filter((text): text is string => !!text);

  const divider = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.divider };

  return (
    <BottomSheet onClose={onClose} backgroundColor={c.modalBackground}>
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <View style={[styles.titleIcon, { backgroundColor: c.accentSoftBackground }]}>
            <ScaleIcon size={20} color={c.accentSoftText} />
          </View>
          <Text style={[styles.title, { color: c.textPrimary }]}>{t('circle.howYouEarn')}</Text>
        </View>

        <ScrollView style={styles.shrink} showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
          <View style={styles.bullets}>
            {bullets.map(text => (
              <View key={text} style={styles.bulletRow}>
                <Text style={[styles.bulletDot, { color: c.textPrimary }]}>•</Text>
                <Text style={[styles.bulletText, { color: c.textPrimary }]}>{text}</Text>
              </View>
            ))}
          </View>

          {rules.tiers.length > 0 && (
            <View>
              <Text style={[styles.subTitle, { color: c.textPrimary }]}>{t('circle.tierTitle')}</Text>
              <Text style={[styles.explain, { color: c.textSecondary }]}>
                {t('circle.tierExplain', { percent: rules.commissionPercent })}
              </Text>
              {rules.tiers.map((tier, index) => (
                <View key={tier.threshold} style={[styles.row, index > 0 && divider]}>
                  <Text style={[styles.rowLabel, { color: c.textPrimary }]}>
                    {t('circle.tierRow', { threshold: tier.threshold })}
                  </Text>
                  <Text style={[styles.rowValue, { color: c.textPrimary }]}>{tier.firstPaymentPercent} %</Text>
                </View>
              ))}
            </View>
          )}

          {rules.tasks.length > 0 && (
            <View>
              <Text style={[styles.subTitle, { color: c.textPrimary }]}>{t('circle.tasks')}</Text>
              {rules.tasks.map((task, index) => (
                <View key={task.id} style={[styles.row, index > 0 && divider]}>
                  <Text style={[styles.rowLabel, { color: c.textPrimary }]}>{task.label}</Text>
                  <Text style={[styles.rowValue, { color: c.textPrimary }]}>
                    {t('circle.taskPerMonth', { count: task.target })}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingBottom: 12, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  titleIcon: { padding: 8, borderRadius: 12 },
  title: { fontSize: 20, fontWeight: '700', flex: 1 },
  body: { gap: 20, paddingBottom: 8 },
  bullets: { gap: 8 },
  bulletRow: { flexDirection: 'row', gap: 8 },
  bulletDot: { fontSize: 14, lineHeight: 19 },
  bulletText: { fontSize: 14, lineHeight: 19, flex: 1 },
  subTitle: { fontSize: 14, fontWeight: '700' },
  explain: { fontSize: 12, lineHeight: 16, marginTop: 4, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingVertical: 10 },
  rowLabel: { fontSize: 14, lineHeight: 19, flexShrink: 1 },
  rowValue: { fontSize: 14, fontWeight: '700' },
});

export default RulesSheet;
