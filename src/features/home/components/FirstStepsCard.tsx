import React, { useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import Touchable from '@components/Touchable';
import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import useHomeTheme from '@hooks/useHomeTheme';
import { ArrowRightIcon } from '@assets/icons';
import { ONBOARDING_TASK_KEYS, OnboardingStatus, OnboardingTaskKey } from '../api/onboardingApi';
import OnboardingChecklist from './OnboardingChecklist';

interface Props {
  status: OnboardingStatus;
  onTaskPress: (task: OnboardingTaskKey) => void;
  onClaimReward: () => void;
  isClaiming: boolean;
}

const NEXT_TASKS = 2;

/**
 * "First steps", compact: progress, the next two tasks and the reward. The
 * full list of ten opens in a sheet. Inicio only mounts it while the reward is
 * unclaimed — once claimed, the user's shortcuts take its place.
 */
function FirstStepsCard({ status, onTaskPress, onClaimReward, isClaiming }: Props) {
  const { t } = useTranslation();
  const h = useHomeTheme().home;
  const [showAll, setShowAll] = useState(false);
  const sheetRef = useRef<BottomSheetHandle>(null);

  const pending = ONBOARDING_TASK_KEYS.filter(key => !status.tasks[key]).slice(0, NEXT_TASKS);
  const progress = status.totalCount > 0 ? status.completedCount / status.totalCount : 0;

  const openTask = (task: OnboardingTaskKey) => {
    if (showAll) sheetRef.current?.close(() => onTaskPress(task));
    else onTaskPress(task);
  };

  return (
    <View style={[styles.card, { backgroundColor: h.stepsBackground }]}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: h.panelTitle }]}>{t('home.onboardingTitle')}</Text>
        <View style={[styles.badge, { backgroundColor: h.stepsBadgeBackground }]}>
          <Text style={[styles.badgeText, { color: h.stepsBadgeText }]}>
            {t('home.earnGems', { gems: status.rewardGems })}
          </Text>
        </View>
      </View>

      <View style={styles.progressRow}>
        <View style={[styles.track, { backgroundColor: h.stepsTrack }]}>
          <View style={[styles.fill, { backgroundColor: h.stepsFill, width: `${Math.round(progress * 100)}%` }]} />
        </View>
        <Text style={[styles.count, { color: h.panelMuted }]}>
          {status.completedCount}/{status.totalCount}
        </Text>
      </View>

      {status.allCompleted ? (
        <Touchable
          onPress={onClaimReward}
          disabled={isClaiming}
          borderRadius={12}
          style={[styles.claim, { backgroundColor: h.claimButton }, isClaiming && styles.disabled]}
        >
          {isClaiming ? (
            <ActivityIndicator size="small" color={h.claimButtonText} />
          ) : (
            <Text style={[styles.claimText, { color: h.claimButtonText }]}>
              {t('home.onboardingClaim', { gems: status.rewardGems })}
            </Text>
          )}
        </Touchable>
      ) : (
        pending.map(key => (
          <Touchable
            key={key}
            onPress={() => openTask(key)}
            borderRadius={12}
            style={[styles.task, { backgroundColor: h.stepsRowBackground }]}
          >
            <Text style={[styles.taskText, { color: h.panelTitle }]} numberOfLines={1}>
              {t(`home.onboardingTask_${key}`)}
            </Text>
            <ArrowRightIcon size={16} color={h.planDot} />
          </Touchable>
        ))
      )}

      <Touchable onPress={() => setShowAll(true)} borderRadius={8} style={styles.linkButton}>
        <Text style={[styles.link, { color: h.linkText }]}>
          {t('home.seeAllTasks', { total: status.totalCount })}
        </Text>
      </Touchable>

      {showAll && (
        <BottomSheet ref={sheetRef} onClose={() => setShowAll(false)} backgroundColor={h.background}>
          <ScrollView contentContainerStyle={styles.sheetContent}>
            <OnboardingChecklist
              status={status}
              onTaskPress={openTask}
              onClaimReward={onClaimReward}
              isClaiming={isClaiming}
            />
          </ScrollView>
        </BottomSheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  track: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: {
    height: 6,
    borderRadius: 3,
  },
  count: {
    fontSize: 12,
    fontWeight: '600',
  },
  task: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  taskText: {
    flex: 1,
    fontSize: 13,
  },
  claim: {
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimText: {
    fontSize: 14,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
  linkButton: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  link: {
    fontSize: 12,
    fontWeight: '600',
  },
  sheetContent: {
    padding: 16,
    paddingBottom: 24,
  },
});

export default FirstStepsCard;
