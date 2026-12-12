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
import ShortcutsGrid, { ShortcutGate } from './ShortcutsGrid';
import { HomeShortcutKey } from '../homeShortcuts';

interface HomePanelProps {
  profile: UserProfile | null;
  /** Firebase display name, used until the profile has loaded. */
  fallbackName?: string | null;
  onboarding: OnboardingStatus | null;
  onClaimReward: () => void;
  isClaimingReward: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  /** Opens the stylist chat, which sends this message (may be empty) in the chosen mode. */
  onAskStylist: (draft: string, visionary?: boolean) => void;
  onAddItems: () => void;
  /** Cápsula: Styles with the outfit-ideas creator open (zena intent `capsule`). */
  onOpenCapsule: () => void;
  /** Estilos con IA: Styles with the beauty creator open (intent `beauty`). */
  onOpenBeauty: () => void;
  onOpenCreateOutfit: () => void;
  onOpenSecondLife: () => void;
  onOpenAgenda: () => void;
  /** Agenda with the new plan form open (intent `newTrip`). */
  onNewTrip: () => void;
  /** Agenda with Auto-asignar open (intent `autoAssign`). */
  onAutoAssign: () => void;
  onOpenAvatar: () => void;
  onOpenColorimetry: () => void;
  onOpenStylePrompt: () => void;
  onOpenLooks: () => void;
  onOpenCloset: () => void;
  onOpenFriends: () => void;
  onOpenMessages: () => void;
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
  onOpenBeauty,
  onOpenCreateOutfit,
  onOpenSecondLife,
  onOpenAgenda,
  onNewTrip,
  onAutoAssign,
  onOpenAvatar,
  onOpenColorimetry,
  onOpenStylePrompt,
  onOpenLooks,
  onOpenCloset,
  onOpenFriends,
  onOpenMessages,
  onOpenPlans,
  onTaskPress,
}: HomePanelProps) {
  const { t } = useTranslation();
  const h = useHomeTheme().home;
  const { isAllowed, requiredPlan } = usePlanAccess();
  const [upgradePlan, setUpgradePlan] = useState<RequiredPlan | null>(null);

  // zena: "Hola, {first name}" on Inicio.
  const name = (getDisplayName(profile) || fallbackName || t('home.defaultName')).split(/\s+/)[0];
  const agendaAllowed = isAllowed('autoAssign');
  const capsuleAllowed = isAllowed('outfitIdea');
  const visionaryAllowed = isAllowed('chatVisionary');
  const beautyAllowed = isAllowed('haircut');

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

  const openShortcut = (key: HomeShortcutKey) => {
    switch (key) {
      case 'avatar': onOpenAvatar(); break;
      case 'colorimetry': onOpenColorimetry(); break;
      case 'newTrip': onNewTrip(); break;
      case 'sellItem': onOpenSecondLife(); break;
      case 'myLooks': onOpenLooks(); break;
      case 'closet': onOpenCloset(); break;
      case 'createOutfit': onOpenCreateOutfit(); break;
      case 'beauty': onOpenBeauty(); break;
      case 'stylistChat': onAskStylist(''); break;
      case 'friends': onOpenFriends(); break;
      case 'messages': onOpenMessages(); break;
      case 'stylePrompt': onOpenStylePrompt(); break;
    }
  };

  const gateOpen = (gate: ShortcutGate) => (gate === 'agenda' ? agendaAllowed : beautyAllowed);
  const lockedGate = (gate: ShortcutGate) =>
    setUpgradePlan(requiredPlan(gate === 'agenda' ? 'autoAssign' : 'haircut'));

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
          onVisionaryLocked={() => setUpgradePlan(requiredPlan('chatVisionary'))}
        />

        <QuickAccess items={quickItems} />

        <TodayCard
          agendaAllowed={agendaAllowed}
          onOpenAgenda={onOpenAgenda}
          onAutoAssign={onAutoAssign}
          onLocked={lockedAgenda}
        />

        {showFirstSteps && onboarding && (
          <FirstStepsCard
            status={onboarding}
            onTaskPress={onTaskPress}
            onClaimReward={onClaimReward}
            isClaiming={isClaimingReward}
          />
        )}

        {showShortcuts && (
          <ShortcutsGrid onSelect={openShortcut} isGateOpen={gateOpen} onLocked={lockedGate} />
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
