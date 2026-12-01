import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Touchable from '@components/Touchable';
import useCircleTheme from '@hooks/useCircleTheme';
import { ChevronRightIcon, ScaleIcon } from '@assets/icons';
import { isCurrentMonth } from '../circleRules';
import { AmbassadorSelf } from '../types';
import { Section, useCircleFormat } from './CirclePieces';
import MonthFilter from './MonthFilter';
import { MonthBonusCard, MonthEarningsCard } from './MonthCards';
import RulesSheet from './RulesSheet';
import TaskCard from './TaskCard';

/**
 * Cumplimiento — zena `ComplianceTab`: the rules at hand, the month picker,
 * the month's tasks with their evidences, what the month adds up to and the
 * tier bonus.
 */
function ComplianceTab({ data }: { data: AmbassadorSelf }) {
  const { t } = useCircleFormat();
  const c = useCircleTheme().circle;
  const [monthKey, setMonthKey] = useState(data.months[0]?.month ?? '');
  const [rulesOpen, setRulesOpen] = useState(false);

  const current = data.months.find(m => m.month === monthKey) ?? data.months[0];
  if (!current) return null;
  // Only the current month takes evidences: a closed month's bonus depends on them.
  const isCurrent = isCurrentMonth(current, data.months);

  return (
    <View style={styles.stack}>
      <Touchable
        testID="circle.rules"
        onPress={() => setRulesOpen(true)}
        borderRadius={16}
        style={[styles.rules, { backgroundColor: c.accentSoftBackground, borderColor: c.accentSoftBorder }]}
      >
        <View style={styles.rulesLeft}>
          <ScaleIcon size={16} color={c.accentSoftText} />
          <Text style={[styles.rulesText, { color: c.accentSoftText }]}>{t('circle.rulesReminder')}</Text>
        </View>
        <ChevronRightIcon size={16} color={c.accentSoftText} />
      </Touchable>

      <MonthFilter
        months={data.months}
        value={current.month}
        onChange={setMonthKey}
        title={t('circle.tasks')}
      />

      <Section title={t('circle.tasks')}>
        <Text testID={isCurrent ? 'circle.monthOpen' : 'circle.monthClosed'} style={[styles.hint, { color: c.textSecondary }]}>
          {isCurrent ? t('circle.evidenceHint') : t('circle.monthClosed')}
        </Text>
        {current.tasks.length === 0 ? (
          <Text style={[styles.empty, { color: c.textSecondary }]}>{t('circle.noTasks')}</Text>
        ) : (
          <View style={styles.tasks}>
            {current.tasks.map(task => (
              <TaskCard
                key={`${current.month}-${task.id}`}
                task={task}
                evidences={data.evidences.filter(
                  evidence => evidence.taskId === task.id && evidence.month === current.month,
                )}
                canUpload={isCurrent}
              />
            ))}
          </View>
        )}
        {current.tasks.length > 0 && (
          <Text
            testID={current.tasksMet ? 'circle.tasksMet' : 'circle.tasksPending'}
            style={[styles.met, { color: current.tasksMet ? c.success.text : c.warning.text }]}
          >
            {current.tasksMet ? t('circle.tasksMet') : t('circle.tasksPending')}
          </Text>
        )}
      </Section>

      <MonthEarningsCard data={data} month={current} />
      <MonthBonusCard month={current} />

      {rulesOpen && <RulesSheet rules={data.rules} onClose={() => setRulesOpen(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 20 },
  rules: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rulesLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  rulesText: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  hint: { fontSize: 12, lineHeight: 16, marginTop: -4, marginBottom: 12 },
  empty: { fontSize: 14 },
  tasks: { gap: 12 },
  met: { marginTop: 16, fontSize: 14, fontWeight: '600' },
});

export default ComplianceTab;
