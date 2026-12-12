import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import Touchable from '@components/Touchable';
import useStylesTheme from '@hooks/useStylesTheme';
import useCommonTheme from '@hooks/useCommonTheme';
import { GemIcon } from '@assets/icons';

interface Props {
  visible: boolean;
  /** What the message costs, in gems (from the tarifario). */
  cost: number;
  /** The user's balance, when known. */
  balance: number | null;
  onGetGems: () => void;
  onClose: () => void;
}

/**
 * zena `OutOfTokensModal`, opened by the stylist chat when the server answers
 * 402: the message costs more than the user has. Dismissed by the backdrop or
 * "Ahora no", as every dialog in the app.
 */
function OutOfGemsModal({ visible, cost, balance, onGetGems, onClose }: Props) {
  const { t } = useTranslation();
  const { styles: s } = useStylesTheme();
  const c = useCommonTheme().common;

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
          <Text style={[styles.title, { color: s.chatTitle }]}>{t('styles.stylistChat.outOfGemsTitle')}</Text>
          <Text style={[styles.body, { color: s.chatSubtitle }]}>
            {balance === null
              ? t('styles.stylistChat.outOfGemsBodyNoBalance', { gems: cost })
              : t('styles.stylistChat.outOfGemsBody', { gems: cost, balance })}
          </Text>
          <Touchable onPress={onGetGems} borderRadius={14} style={[styles.cta, { backgroundColor: s.chatSendBackground }]}>
            <Text style={[styles.ctaText, { color: s.chatSendIcon }]}>{t('styles.stylistChat.getGems')}</Text>
          </Touchable>
          <Touchable onPress={onClose} borderRadius={8} style={styles.dismiss}>
            <Text style={[styles.dismissText, { color: s.chatSubtitle }]}>{t('styles.stylistChat.notNow')}</Text>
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
  cta: {
    alignSelf: 'stretch',
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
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
