import React, { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import Touchable from '@components/Touchable';
import useStylesTheme from '@hooks/useStylesTheme';
import { GemIcon } from '@assets/icons';

export interface ConfirmRequest {
  title: string;
  message: string;
  /** Without one the sheet is a plain notice with a single acknowledge button. */
  confirmLabel?: string;
  onConfirm?: () => void;
  /** `danger` for destructive actions (delete). */
  tone?: 'primary' | 'danger';
  /** Gems the action spends — shown on the confirm button. */
  gemCost?: number;
}

interface ConfirmSheetProps {
  request: ConfirmRequest;
  onClose: () => void;
}

/**
 * Confirmation for an action in Styles, as a bottom sheet like the rest of
 * the module's dialogs instead of the system alert. The action runs after the
 * slide-out, so the sheet animates away before the screen reacts.
 */
function ConfirmSheet({ request, onClose }: ConfirmSheetProps) {
  const {
    title, message, confirmLabel, onConfirm, tone = 'primary', gemCost,
  } = request;
  const sheetRef = useRef<BottomSheetHandle>(null);
  const { styles: s } = useStylesTheme();
  const { t } = useTranslation();

  const isDanger = tone === 'danger';
  const hasConfirm = !!confirmLabel && !!onConfirm;
  const confirmColors = isDanger
    ? { background: s.buttonDanger, border: s.buttonDangerBorder, text: s.buttonDangerText }
    : { background: s.buttonPrimary, border: s.buttonPrimary, text: s.buttonPrimaryText };

  return (
    <BottomSheet ref={sheetRef} onClose={onClose} backgroundColor={s.modalBackground}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: s.modalTitle }]}>{title}</Text>
        <Text style={[styles.message, { color: s.modalSubtitle }]}>{message}</Text>

        <View style={styles.buttons}>
          <Touchable
            onPress={() => sheetRef.current?.close()}
            borderRadius={10}
            style={[
              styles.btn,
              { backgroundColor: s.buttonSecondary, borderColor: s.buttonSecondaryBorder },
            ]}
          >
            <Text style={[styles.btnText, { color: s.buttonSecondaryText }]}>
              {hasConfirm ? t('common.cancel') : t('common.ok')}
            </Text>
          </Touchable>

          {hasConfirm && (
            <Touchable
              onPress={() => sheetRef.current?.close(onConfirm)}
              borderRadius={10}
              style={[
                styles.btn,
                { backgroundColor: confirmColors.background, borderColor: confirmColors.border },
              ]}
            >
              {!!gemCost && (
                <View style={styles.gemCost}>
                  <GemIcon size={12} color={confirmColors.text} />
                  <Text style={[styles.gemCostText, { color: confirmColors.text }]}>
                    -{gemCost}G
                  </Text>
                </View>
              )}
              <Text style={[styles.btnText, { color: confirmColors.text }]} numberOfLines={1}>
                {confirmLabel}
              </Text>
            </Touchable>
          )}
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 24,
    paddingTop: 8,
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
  },
  buttons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  btn: {
    flex: 1,
    minHeight: 46,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  gemCost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  gemCostText: {
    fontSize: 11,
    fontWeight: '700',
  },
});

export default ConfirmSheet;
