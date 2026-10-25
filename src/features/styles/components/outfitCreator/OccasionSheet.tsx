import React, { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import Touchable from '@components/Touchable';
import useStylesTheme from '@hooks/useStylesTheme';
import { CheckIcon } from '@assets/icons';
import { Occasion } from '@features/schedule/types';

/** Same list and order as the Agenda (zena `constants/occasions.ts`). */
export const OCCASIONS: Occasion[] = ['work', 'casual', 'date', 'party', 'sport', 'travel', 'home'];

export const occasionLabelKey = (occasion: Occasion) =>
  `schedule.occasion${occasion[0].toUpperCase()}${occasion.slice(1)}`;

interface OccasionSheetProps {
  value: Occasion;
  onChange: (value: Occasion) => void;
  onClose: () => void;
}

/** zena's OccasionSelect is a native <select>; on mobile, a sheet of options. */
function OccasionSheet({ value, onChange, onClose }: OccasionSheetProps) {
  const sheetRef = useRef<BottomSheetHandle>(null);
  const { styles: s } = useStylesTheme();
  const { t } = useTranslation();

  return (
    <BottomSheet ref={sheetRef} onClose={onClose} backgroundColor={s.modalBackground}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: s.modalTitle }]}>{t('styles.occasionLabel')}</Text>
        {OCCASIONS.map(occasion => {
          const isOn = occasion === value;
          return (
            <Touchable
              key={occasion}
              onPress={() => sheetRef.current?.close(() => onChange(occasion))}
              borderRadius={12}
              style={[
                styles.option,
                isOn
                  ? { borderColor: s.creatorOptionActiveBorder, backgroundColor: s.creatorOptionActiveBackground }
                  : { borderColor: s.modalBorder },
              ]}
            >
              <Text style={[styles.optionText, { color: s.modalTitle }]}>{t(occasionLabelKey(occasion))}</Text>
              {isOn && <CheckIcon size={16} color={s.creatorCheckOn} />}
            </Touchable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 24,
    paddingTop: 8,
    gap: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '600',
  },
});

export default OccasionSheet;
