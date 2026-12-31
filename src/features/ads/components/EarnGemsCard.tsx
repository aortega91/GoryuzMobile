import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import Touchable from '@components/Touchable';
import useAdsTheme from '@hooks/useAdsTheme';
import { GemIcon, PlayCircleIcon } from '@assets/icons';
import { requestEarnGems } from '../earnGems';
import useRewardedAds from '../useRewardedAds';

/** Inicio: "Gana 2 gemas". Hidden for paid plans and once the ads run out. */
function EarnGemsCard() {
  const { t } = useTranslation();
  const a = useAdsTheme().ads;
  const rewarded = useRewardedAds();
  if (!rewarded || rewarded.remaining === 0) return null;

  return (
    <Touchable
      testID="home.earnGems"
      onPress={requestEarnGems}
      borderRadius={18}
      style={[styles.card, { backgroundColor: a.cardBackground }]}
    >
      <View style={[styles.icon, { backgroundColor: a.gemTint }]}>
        <GemIcon size={20} color={a.gemInk} />
      </View>
      <View style={styles.texts}>
        <Text style={[styles.title, { color: a.title }]}>{t('ads.cardTitle', { gems: rewarded.gems })}</Text>
        <Text style={[styles.subtitle, { color: a.text }]}>
          {t('ads.remaining', { count: rewarded.remaining })}
        </Text>
      </View>
      <PlayCircleIcon size={26} color={a.gemInk} />
    </Touchable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
  },
});

export default EarnGemsCard;
