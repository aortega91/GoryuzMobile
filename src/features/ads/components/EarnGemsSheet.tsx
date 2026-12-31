import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import Touchable from '@components/Touchable';
import useAdsTheme from '@hooks/useAdsTheme';
import toast from '@utilities/toast';
import { AppDispatch, RootState } from '@utilities/store';
import { GemIcon, PlayCircleIcon } from '@assets/icons';
import { loadAdsStatus } from '../adsSlice';
import { loadRewardedAd, playRewardedAd, waitForAdReward } from '../adsService';
import type { AdsStatus } from '../api/adsApi';

interface Props {
  rewarded: AdsStatus['rewarded'];
  onViewPlan: () => void;
  onClose: () => void;
}

type Stage = 'idle' | 'loading' | 'crediting';

/**
 * "Gana gemas": what an ad pays, how many are left (one gem each) and the
 * button. The gems are credited by the server, so after the ad it waits a few
 * seconds for them; closing the sheet meanwhile loses nothing.
 */
function EarnGemsSheet({ rewarded, onViewPlan, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const a = useAdsTheme().ads;
  const dispatch = useDispatch<AppDispatch>();
  const userId = useSelector((state: RootState) => state.profile.data?.id);
  const balance = useSelector((state: RootState) => state.profile.data?.tokens ?? 0);
  const sheetRef = useRef<BottomSheetHandle>(null);
  const mounted = useRef(true);
  const gemScale = useRef(new Animated.Value(1)).current;
  const [stage, setStage] = useState<Stage>('idle');
  const [notice, setNotice] = useState<string | null>(null);

  const {
    gems, limit, remaining, nextAvailableAt,
  } = rewarded;
  const hasAds = remaining > 0;

  useEffect(() => {
    mounted.current = true;
    dispatch(loadAdsStatus());
    return () => {
      mounted.current = false;
    };
  }, [dispatch]);

  // Loaded while the user reads, so the button answers at once.
  useEffect(() => {
    if (userId && hasAds) loadRewardedAd(userId);
  }, [userId, hasAds]);

  const celebrate = () => {
    gemScale.setValue(1.4);
    Animated.spring(gemScale, { toValue: 1, friction: 3, useNativeDriver: true }).start();
  };

  // Inside the sheet, because its Modal covers toasts; a toast once it's closed.
  const tell = (message: string) => {
    if (mounted.current) setNotice(message);
    else toast.info(message);
  };

  const handleWatch = async () => {
    if (!userId) return;
    setNotice(null);
    setStage('loading');
    try {
      const ready = await loadRewardedAd(userId);
      // Closed while loading: an ad now would come out of nowhere.
      if (!mounted.current) return;
      if (!ready) {
        tell(t('ads.unavailable'));
        return;
      }
      const nonce = await playRewardedAd();
      if (!nonce) {
        tell(t('ads.notFinished'));
        return;
      }
      setStage('crediting');
      if (await waitForAdReward(nonce)) {
        celebrate();
        tell(t('ads.credited', { gems }));
      } else {
        tell(t('ads.creditPending', { gems }));
      }
    } catch {
      // The service already logged it.
      tell(t('ads.unavailable'));
    } finally {
      setStage('idle');
    }
  };

  const nextTime = nextAvailableAt
    ? new Date(nextAvailableAt).toLocaleString(i18n.language, {
      weekday: 'long', hour: 'numeric', minute: '2-digit',
    })
    : null;
  const busy = stage !== 'idle';

  const label = () => {
    if (stage === 'loading') return t('ads.loading');
    if (stage === 'crediting') return t('ads.crediting');
    return hasAds ? t('ads.watch', { gems }) : t('ads.noneLeft');
  };

  return (
    <BottomSheet ref={sheetRef} onClose={onClose} backgroundColor={a.sheetBackground}>
      <View style={styles.content}>
        <Animated.View style={[styles.gem, { backgroundColor: a.gemTint, transform: [{ scale: gemScale }] }]}>
          <GemIcon size={34} color={a.gemInk} />
        </Animated.View>
        <Text style={[styles.title, { color: a.title }]}>{t('ads.sheetTitle')}</Text>
        <Text style={[styles.body, { color: a.text }]}>{t('ads.sheetBody', { gems })}</Text>

        <View style={styles.pips}>
          {Array.from({ length: limit }, (_, i) => (
            <View
              key={i}
              style={[styles.pip, { backgroundColor: i < remaining ? a.gemTint : a.pipEmpty }]}
            >
              <GemIcon size={16} color={i < remaining ? a.gemInk : a.text} strokeWidth={i < remaining ? 2 : 1} />
            </View>
          ))}
        </View>
        <Text style={[styles.caption, { color: a.text }]}>
          {hasAds || !nextTime ? t('ads.remaining', { count: remaining }) : t('ads.nextAt', { time: nextTime })}
          {' · '}
          {t('ads.balance', { count: balance })}
        </Text>

        {notice && (
          <Text accessibilityLiveRegion="polite" style={[styles.notice, { color: a.gemInk }]}>{notice}</Text>
        )}

        <Touchable
          testID="ads.watch"
          onPress={handleWatch}
          disabled={busy || !hasAds || !userId}
          borderRadius={14}
          style={[styles.cta, { backgroundColor: a.ctaBackground }, (busy || !hasAds) && styles.disabled]}
        >
          {busy ? (
            <ActivityIndicator size="small" color={a.ctaText} />
          ) : (
            <PlayCircleIcon size={20} color={a.ctaText} />
          )}
          <Text style={[styles.ctaText, { color: a.ctaText }]}>{label()}</Text>
        </Touchable>
        <Touchable
          onPress={() => sheetRef.current?.close(onViewPlan)}
          disabled={busy}
          borderRadius={8}
          style={[styles.link, busy && styles.disabled]}
        >
          <Text style={[styles.linkText, { color: a.link }]}>{t('ads.viewPlan')}</Text>
        </Touchable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 8,
    gap: 12,
  },
  gem: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  pips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  pip: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    fontSize: 12,
    textAlign: 'center',
  },
  notice: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  cta: {
    alignSelf: 'stretch',
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  ctaText: {
    fontSize: 15,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
  link: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
  },
});

export default EarnGemsSheet;
