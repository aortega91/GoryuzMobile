import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import Touchable from '@components/Touchable';
import useStylesTheme from '@hooks/useStylesTheme';
import useCommonTheme from '@hooks/useCommonTheme';
import { GemIcon, PlayCircleIcon } from '@assets/icons';
import { OutOfGemsDetail } from '@utilities/outOfGems';

interface Props {
  visible: boolean;
  /** From the 402: action (tarifario key), cost and balance. Any of them may be missing. */
  detail: OutOfGemsDetail | null;
  onGetGems: () => void;
  /** Gems a rewarded ad pays; null when there is none to offer. */
  adGems: number | null;
  onEarnGems: () => void;
  onClose: () => void;
}

/**
 * zena `OutOfTokensModal` ("Te faltan gemas"): opened for any 402 by the
 * bridge in `@utilities/outOfGems`. Names the action, its price and the
 * balance when the server sent them. Dismissed by the backdrop or "Ahora no".
 */
function OutOfGemsModal({
  visible, detail, onGetGems, adGems, onEarnGems, onClose,
}: Props) {
  const { t, i18n } = useTranslation();
  const { styles: s } = useStylesTheme();
  const c = useCommonTheme().common;

  const actionKey = detail?.action ? `gems.action_${detail.action}` : null;
  const label = actionKey && i18n.exists(actionKey) ? t(actionKey) : null;
  const cost = detail?.cost;
  const balance = detail?.balance ?? 0;
  const message =
    cost == null
      ? t('gems.outOfGemsGeneric')
      : label
      ? t('gems.outOfGemsAction', { action: label, cost, balance })
      : t('gems.outOfGemsCost', { cost, balance });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Touchable onPress={onClose} borderRadius={0} style={[styles.backdrop, { backgroundColor: c.overlayDark }]}>
        <Touchable
          onPress={() => {}}
          borderRadius={24}
          style={[styles.card, { backgroundColor: s.chatBackground, borderColor: s.chatModelBubbleBorder }]}
        >
          <View style={[styles.icon, { backgroundColor: s.chatGemBarBackground }]}>
            <GemIcon size={28} color={s.chatGemIcon} />
          </View>
          <Text style={[styles.title, { color: s.chatTitle }]}>{t('gems.outOfGemsTitle')}</Text>
          <Text style={[styles.body, { color: s.chatSubtitle }]}>{message}</Text>
          <Text style={[styles.hint, { color: s.chatSubtitle }]}>{t('gems.outOfGemsHint')}</Text>
          <Touchable onPress={onGetGems} borderRadius={14} style={[styles.cta, { backgroundColor: s.chatSendBackground }]}>
            <Text style={[styles.ctaText, { color: s.chatSendIcon }]}>{t('gems.outOfGemsBuy')}</Text>
          </Touchable>
          {adGems !== null && (
            <Touchable
              testID="outOfGems.watchAd"
              onPress={onEarnGems}
              borderRadius={14}
              style={[styles.adCta, { borderColor: s.chatSendBackground }]}
            >
              <PlayCircleIcon size={18} color={s.chatSendBackground} />
              <Text style={[styles.ctaText, { color: s.chatSendBackground }]}>{t('ads.watch', { gems: adGems })}</Text>
            </Touchable>
          )}
          <Touchable onPress={onClose} borderRadius={8} style={styles.dismiss}>
            <Text style={[styles.dismissText, { color: s.chatSubtitle }]}>{t('gems.outOfGemsLater')}</Text>
          </Touchable>
        </Touchable>
      </Touchable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  hint: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  cta: {
    alignSelf: 'stretch',
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  adCta: {
    alignSelf: 'stretch',
    height: 50,
    borderRadius: 14,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaText: {
    fontSize: 15,
    fontWeight: '700',
  },
  dismiss: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  dismissText: {
    fontSize: 13,
    fontWeight: '600',
  },
});

export default OutOfGemsModal;
