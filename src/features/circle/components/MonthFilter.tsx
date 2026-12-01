import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import Touchable from '@components/Touchable';
import useCircleTheme from '@hooks/useCircleTheme';
import { CheckIcon, ChevronDownIcon } from '@assets/icons';
import { AmbassadorMonth } from '../types';
import { useCircleFormat } from './CirclePieces';

export const ALL_MONTHS = 'all';

interface Props {
  months: AmbassadorMonth[];
  value: string;
  onChange: (month: string) => void;
  /** Sheet title */
  title: string;
  /** Offer "Todos los meses" first */
  allowAll?: boolean;
  testID?: string;
}

/**
 * zena `MonthFilter`: a pill showing the selected month that opens a sheet
 * with the months of the history (newest first), plus "Todos los meses".
 */
function MonthFilter({ months, value, onChange, title, allowAll, testID = 'monthFilter' }: Props) {
  const { t, monthLabel } = useCircleFormat();
  const c = useCircleTheme().circle;
  const sheetRef = useRef<BottomSheetHandle>(null);
  const [open, setOpen] = useState(false);

  const options = [
    ...(allowAll ? [{ value: ALL_MONTHS, label: t('circle.allMonths') }] : []),
    ...months.map(m => ({ value: m.month, label: monthLabel(m.month) })),
  ];
  const selected = options.find(option => option.value === value) ?? options[0];

  return (
    <>
      <Touchable
        testID={testID}
        onPress={() => setOpen(true)}
        borderRadius={12}
        style={[styles.trigger, { backgroundColor: c.inputBackground, borderColor: c.inputBorder }]}
      >
        <Text style={[styles.triggerText, { color: c.inputLabel }]} numberOfLines={1}>
          {selected?.label}
        </Text>
        <ChevronDownIcon size={16} color={c.textSecondary} />
      </Touchable>

      {open && (
        <BottomSheet ref={sheetRef} onClose={() => setOpen(false)} backgroundColor={c.modalBackground}>
          <View style={styles.sheet}>
            <Text style={[styles.title, { color: c.textPrimary }]}>{title}</Text>
            <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
              {options.map(option => {
                const isSelected = option.value === selected?.value;
                return (
                  <Touchable
                    key={option.value}
                    testID={`monthFilter.option.${option.value}`}
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => sheetRef.current?.close(() => onChange(option.value))}
                    borderRadius={12}
                    style={[styles.option, isSelected && { backgroundColor: c.accentSoftBackground }]}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        { color: isSelected ? c.accentSoftText : c.textPrimary },
                        isSelected && styles.optionSelected,
                      ]}
                    >
                      {option.label}
                    </Text>
                    {isSelected && <CheckIcon size={16} color={c.accentSoftText} />}
                  </Touchable>
                );
              })}
            </ScrollView>
          </View>
        </BottomSheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: 'flex-end',
    maxWidth: '100%',
  },
  triggerText: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  sheet: { paddingHorizontal: 24, paddingBottom: 12, flexShrink: 1 },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  list: { flexShrink: 1 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
  },
  optionText: { fontSize: 15 },
  optionSelected: { fontWeight: '700' },
});

export default MonthFilter;
