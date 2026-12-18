import React, { useEffect, useState } from 'react';
import {
  AppState, Linking, Modal, StyleSheet, Text, View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import Touchable from '@components/Touchable';
import useCommonTheme from '@hooks/useCommonTheme';
import useStylesTheme from '@hooks/useStylesTheme';
import { SparklesIcon } from '@assets/icons';
import {
  checkAppVersion,
  DEFAULT_STORE_URL,
  dismissOptionalUpdate,
  subscribeUpdateState,
  UpdateState,
} from '@utilities/appVersion';

const PACKAGE = 'com.goryuz.app';

/** The Play Store app first; the web page if it isn't there. */
function openStore(storeUrl?: string) {
  Linking.openURL(`market://details?id=${PACKAGE}`).catch(() => {
    Linking.openURL(storeUrl || DEFAULT_STORE_URL).catch(() => {});
  });
}

/**
 * Mounted once at the root (covers Login too). Checks zena's
 * /api/app/version on launch and every time the app comes back to the
 * foreground, and listens for the 426 the API client reports.
 *  - required: a screen that can't be dismissed — "Actualiza para seguir".
 *  - optional: "Hay una nueva versión", with "Ahora no" (not again for that version).
 */
function UpdateGate() {
  const { t, i18n } = useTranslation();
  const { styles: s } = useStylesTheme();
  const c = useCommonTheme().common;
  const [update, setUpdate] = useState<UpdateState>({ kind: 'none' });

  useEffect(() => {
    const unsubscribe = subscribeUpdateState(setUpdate);
    checkAppVersion(true);
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active') checkAppVersion();
    });
    return () => {
      unsubscribe();
      sub.remove();
    };
  }, []);

  if (update.kind === 'none') return null;

  const required = update.kind === 'required';
  const { info } = update;
  const lang = (i18n.language || 'es').slice(0, 2);
  // The server's text for the blocking screen, in the user's language; ours otherwise.
  const serverMessage = required ? info?.message?.[lang] : undefined;
  const body = serverMessage
    || (required
      ? t('update.requiredBody')
      : t('update.optionalBody', { version: info?.latestVersionName || '' }));

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      // Back can't dismiss the blocking screen.
      onRequestClose={required ? () => {} : dismissOptionalUpdate}
    >
      <View style={[styles.backdrop, { backgroundColor: c.overlayDark }]}>
        <View style={[styles.card, { backgroundColor: s.chatBackground, borderColor: s.chatModelBubbleBorder }]}>
          <View style={[styles.icon, { backgroundColor: s.chatGemBarBackground }]}>
            <SparklesIcon size={28} color={s.chatGemIcon} />
          </View>
          <Text style={[styles.title, { color: s.chatTitle }]}>
            {required ? t('update.requiredTitle') : t('update.optionalTitle')}
          </Text>
          <Text style={[styles.body, { color: s.chatSubtitle }]}>{body}</Text>
          <Touchable
            onPress={() => openStore(info?.storeUrl)}
            borderRadius={14}
            style={[styles.cta, { backgroundColor: s.chatSendBackground }]}
          >
            <Text style={[styles.ctaText, { color: s.chatSendIcon }]}>{t('update.cta')}</Text>
          </Touchable>
          {!required && (
            <Touchable onPress={dismissOptionalUpdate} borderRadius={8} style={styles.dismiss}>
              <Text style={[styles.dismissText, { color: s.chatSubtitle }]}>{t('update.later')}</Text>
            </Touchable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24,
  },
  card: {
    width: '100%', maxWidth: 360, borderRadius: 24, borderWidth: 1, padding: 24, alignItems: 'center', gap: 12,
  },
  icon: {
    width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  body: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  cta: {
    alignSelf: 'stretch', height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 4,
  },
  ctaText: { fontSize: 15, fontWeight: '700' },
  dismiss: { paddingVertical: 6, paddingHorizontal: 12 },
  dismissText: { fontSize: 13, fontWeight: '600' },
});

export default UpdateGate;
