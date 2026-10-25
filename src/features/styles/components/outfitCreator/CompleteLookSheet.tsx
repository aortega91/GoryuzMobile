import React, { useRef, useState } from 'react';
import {
  ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import Touchable from '@components/Touchable';
import useStylesTheme from '@hooks/useStylesTheme';
import { CheckIcon, Wand2Icon } from '@assets/icons';

type IconComponent = React.ComponentType<{ size?: number; color?: string }>;

export interface CompletableSlot {
  id: string;
  label: string;
  Icon: IconComponent;
  /** How many garments the closet has for this slot. */
  available: number;
}

interface CompleteLookSheetProps {
  slots: CompletableSlot[];
  onClose: () => void;
  onConfirm: (slotIds: string[]) => void;
}

/**
 * Which gaps the stylist should fill — port of zena's CompleteLookSheet. It
 * asks instead of filling everything at once: maybe only shoes are missing and
 * the user does not want a coat slipped in. All come checked, because
 * completing the whole look is what is asked for most often.
 */
function CompleteLookSheet({ slots, onClose, onConfirm }: CompleteLookSheetProps) {
  const sheetRef = useRef<BottomSheetHandle>(null);
  const { styles: s } = useStylesTheme();
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<string[]>(() => slots.map(slot => slot.id));

  const toggle = (id: string) => setChosen(prev => (
    prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
  ));

  return (
    <BottomSheet ref={sheetRef} onClose={onClose} backgroundColor={s.modalBackground}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Wand2Icon size={20} color={s.buttonPrimary} />
          <Text style={[styles.title, { color: s.modalTitle }]}>{t('styles.creatorAdvise')}</Text>
        </View>
        <Text style={[styles.hint, { color: s.modalSubtitle }]}>{t('styles.completeSheetHint')}</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {slots.map(({
          id, label, Icon, available,
        }) => {
          const isOn = chosen.includes(id);
          return (
            <Touchable
              key={id}
              onPress={() => toggle(id)}
              borderRadius={12}
              style={[
                styles.row,
                isOn
                  ? { borderColor: s.creatorOptionActiveBorder, backgroundColor: s.creatorOptionActiveBackground }
                  : { borderColor: s.modalBorder, backgroundColor: s.modalBackground },
              ]}
            >
              <Icon size={20} color={isOn ? s.creatorCheckOn : s.creatorSlotEmptyText} />
              <View style={styles.rowText}>
                <Text style={[styles.rowLabel, { color: s.modalTitle }]} numberOfLines={1}>{label}</Text>
                <Text style={[styles.rowMeta, { color: s.modalSubtitle }]}>
                  {t('styles.completeSheetAvailable', { count: available })}
                </Text>
              </View>
              <View
                style={[
                  styles.box,
                  isOn
                    ? { backgroundColor: s.creatorCheckOn, borderColor: s.creatorCheckOn }
                    : { borderColor: s.creatorCheckOff },
                ]}
              >
                {isOn && <CheckIcon size={13} color={s.toneOnColor} strokeWidth={3} />}
              </View>
            </Touchable>
          );
        })}
      </ScrollView>

      <View style={styles.footer}>
        <Touchable
          onPress={() => sheetRef.current?.close(() => onConfirm(chosen))}
          disabled={chosen.length === 0}
          borderRadius={12}
          style={[
            styles.confirm,
            { backgroundColor: s.buttonPrimary },
            chosen.length === 0 && styles.disabled,
          ]}
        >
          <Wand2Icon size={16} color={s.buttonPrimaryText} />
          <Text style={[styles.confirmText, { color: s.buttonPrimaryText }]}>
            {t('styles.completeSheetConfirm')}
          </Text>
        </Touchable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  hint: {
    fontSize: 13,
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 12,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowText: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowMeta: {
    fontSize: 11,
    marginTop: 1,
  },
  box: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  confirm: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  confirmText: {
    fontSize: 15,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.4,
  },
});

export default CompleteLookSheet;
