import React, { useRef } from 'react';
import {
  ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import Touchable from '@components/Touchable';
import useSecondLifeTheme from '@hooks/useSecondLifeTheme';
import { CheckIcon, SlidersHorizontalIcon } from '@assets/icons';

export interface FilterOption<T extends string> {
  id: T;
  label: string;
}

interface FilterButtonProps {
  /** Label of the active option, or null when nothing is filtered ("all"). */
  activeLabel: string | null;
  onPress: () => void;
}

/**
 * The single "Filtrar" button that replaced the row of status pills. When a
 * filter is on it turns accent and says which one, so the list never looks
 * mysteriously short.
 */
export function FilterButton({ activeLabel, onPress }: FilterButtonProps) {
  const sl = useSecondLifeTheme().secondLife;
  const { t } = useTranslation();
  const active = activeLabel !== null;
  const color = active ? sl.filterPillActiveText : sl.filterPillText;

  return (
    <View style={styles.row}>
      <Touchable
        onPress={onPress}
        borderRadius={20}
        accessibilityLabel={t('secondLife.filter')}
        style={[
          styles.button,
          active
            ? { backgroundColor: sl.filterPillActiveBackground, borderColor: sl.filterPillActiveBorder }
            : { backgroundColor: sl.filterPillBackground, borderColor: sl.filterPillBorder },
        ]}
      >
        <SlidersHorizontalIcon size={14} color={color} />
        <Text style={[styles.buttonText, { color }]} numberOfLines={1}>
          {active ? `${t('secondLife.filter')} · ${activeLabel}` : t('secondLife.filter')}
        </Text>
      </Touchable>
    </View>
  );
}

interface FilterSheetProps<T extends string> {
  options: FilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  onClose: () => void;
}

/** The status options, one tap to pick: the sheet slides out, then the list filters. */
export function FilterSheet<T extends string>({
  options, value, onChange, onClose,
}: FilterSheetProps<T>) {
  const sheetRef = useRef<BottomSheetHandle>(null);
  const sl = useSecondLifeTheme().secondLife;
  const { t } = useTranslation();

  return (
    <BottomSheet ref={sheetRef} onClose={onClose} backgroundColor={sl.modalBackground}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: sl.modalTitle }]}>{t('secondLife.filter')}</Text>
        {options.map(option => {
          const active = option.id === value;
          return (
            <Touchable
              key={option.id}
              onPress={() => sheetRef.current?.close(() => onChange(option.id))}
              borderRadius={12}
              style={[styles.option, active && { backgroundColor: sl.monthOptionActiveBackground }]}
            >
              <Text style={[styles.optionText, { color: sl.monthOptionText }]}>{option.label}</Text>
              {active && <CheckIcon size={16} color={sl.monthOptionCheck} strokeWidth={3} />}
            </Touchable>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  buttonText: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  body: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
