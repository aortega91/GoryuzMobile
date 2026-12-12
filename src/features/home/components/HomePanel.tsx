import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import UpgradeModal, { RequiredPlan } from '@components/UpgradeModal';
import useHomeTheme from '@hooks/useHomeTheme';
import usePlanAccess from '@hooks/usePlanAccess';
import { CalendarDaysIcon, PlusCircleIcon, RecycleIcon, ShirtIcon } from '@assets/icons';
import { UserProfile } from '../api/profileApi';
import { OnboardingStatus, OnboardingTaskKey } from '../api/onboardingApi';
import StylistCard from './StylistCard';
import QuickAccess, { QuickAccessItem } from './QuickAccess';
import TodayCard from './TodayCard';
import FirstStepsCard from './FirstStepsCard';
import ShortcutsGrid, { ShortcutKey } from './ShortcutsGrid';

interface HomePanelProps {
  profile: UserProfile | null;
  /** Firebase display name, used until the profile has loaded. */
  fallbackName?: string | null;
  onboarding: OnboardingStatus | null;
  onClaimReward: () => void;
  isClaimingReward: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  /** Opens the stylist chat with a first message (may be empty). */
  onAskStylist: (draft: string) => void;
  onAddItems: () => void;
  /** Cápsula: outfit ideas with garments the user doesn't own yet. */
  onOpenCapsule: () => void;
  onOpenSecondLife: () => void;
  onOpenAgenda: () => void;
  onOpenAvatar: () => void;
  onOpenColorimetry: () => void;
  onOpenStylePrompt: () => void;
  onOpenLooks: () => void;
  onOpenCloset: () => void;
  onOpenPlans: () => void;
  onTaskPress: (task: OnboardingTaskKey) => void;
}

/** zena `getDisplayName`: the optional alias wins over the Google name. */
function getDisplayName(profile: UserProfile | null): string {
  if (!profile) return '';
  return profile.alias?.trim() || profile.name?.trim() || '';
}

/**
 * Inicio: the stylist's question, the four pillars, today (expanding into the
 * week) and, until its reward is claimed, the "first steps"; after that, the
 * user's own shortcuts. What the plan doesn't include stays visible, locked,
 * and opens the plan that includes it (zena's tarifario).
 */
function HomePanel({
  profile,
  fallbackName,
  onboarding,
  onClaimReward,
  isClaimingReward,
  isRefreshing,
  onRefresh,
  onAskStylist,
  onAddItems,
  onOpenCapsule,
  onOpenSecondLife,
  onOpenAgenda,
  onOpenAvatar,
  onOpenColorimetry,
  onOpenStylePrompt,
  onOpenLooks,
  onOpenCloset,
  onOpenPlans,
  onTaskPress,
}: HomePanelProps) {
  const { t } = useTranslation();
  const h = useHomeTheme().home;
  const { isAllowed, requiredPlan } = usePlanAccess();
  const [upgradePlan, setUpgradePlan] = useState<RequiredPlan | null>(null);

  const name = getDisplayName(profile) || fallbackName || t('home.defaultName');
  const agendaAllowed = isAllowed('autoAssign');
  const capsuleAllowed = isAllowed('outfitIdea');
  const visionaryAllowed = isAllowed('chatVisionary');

  const lockedAgenda = () => setUpgradePlan(requiredPlan('autoAssign'));

  const quickItems: QuickAccessItem[] = [
    {
      key: 'add',
      label: t('home.quickAddItem'),
      Icon: PlusCircleIcon,
      tint: h.quickTintAdd,
      ink: h.quickInkAdd,
      locked: false,
      onPress: onAddItems,
    },
    {
      key: 'capsule',
      label: t('home.quickCapsule'),
      Icon: ShirtIcon,
      tint: h.quickTintCapsule,
      ink: h.quickInkCapsule,
      locked: !capsuleAllowed,
      onPress: capsuleAllowed ? onOpenCapsule : () => setUpgradePlan(requiredPlan('outfitIdea')),
    },
    {
      key: 'circular',
      label: t('home.quickCircular'),
      Icon: RecycleIcon,
      tint: h.quickTintCircular,
      ink: h.quickInkCircular,
      locked: false,
      onPress: onOpenSecondLife,
    },
    {
      key: 'agenda',
      label: t('home.quickAgenda'),
      Icon: CalendarDaysIcon,
      tint: h.quickTintAgenda,
      ink: h.quickInkAgenda,
      locked: !agendaAllowed,
      onPress: agendaAllowed ? onOpenAgenda : lockedAgenda,
    },
  ];

  const openShortcut = (key: ShortcutKey) => {
    switch (key) {
      case 'addItems': onAddItems(); break;
      case 'avatar': onOpenAvatar(); break;
      case 'colorimetry': onOpenColorimetry(); break;
      case 'newTrip': onOpenAgenda(); break;
      case 'sellItem': onOpenSecondLife(); break;
      case 'myLooks': onOpenLooks(); break;
      case 'stylePrompt': onOpenStylePrompt(); break;
      case 'closet': onOpenCloset(); break;
    }
  };

  // The checklist goes away for good once its gems are collected.
  const showFirstSteps = !!onboarding && !onboarding.rewardClaimed;
  const showShortcuts = !!onboarding && onboarding.rewardClaimed;

  return (
    <>
      <ScrollView
        style={[styles.root, { backgroundColor: h.background }]}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={h.headlineText} />
        }
      >
        <Text style={[styles.greeting, { color: h.headlineText }]}>{t('home.greeting', { name })}</Text>

        <StylistCard
          onAsk={onAskStylist}
          visionaryLocked={!visionaryAllowed}
          onVisionary={visionaryAllowed ? () => onAskStylist('') : () => setUpgradePlan(requiredPlan('chatVisionary'))}
        />

        <QuickAccess items={quickItems} />

        <TodayCard agendaAllowed={agendaAllowed} onOpenAgenda={onOpenAgenda} onLocked={lockedAgenda} />

        {showFirstSteps && onboarding && (
          <FirstStepsCard
            status={onboarding}
            onTaskPress={onTaskPress}
            onClaimReward={onClaimReward}
            isClaiming={isClaimingReward}
          />
        )}

        {showShortcuts && (
          <ShortcutsGrid onSelect={openShortcut} agendaAllowed={agendaAllowed} onLocked={lockedAgenda} />
        )}

        <View style={styles.bottomSpace} />
      </ScrollView>

      <UpgradeModal
        visible={upgradePlan !== null}
        requiredPlan={upgradePlan ?? 'vip'}
        onUpgrade={() => {
          setUpgradePlan(null);
          onOpenPlans();
        }}
        onClose={() => setUpgradePlan(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 16,
  },
  greeting: {
    fontSize: 22,
    fontWeight: '800',
  },
  bottomSpace: {
    height: 16,
  },
});

export default HomePanel;
