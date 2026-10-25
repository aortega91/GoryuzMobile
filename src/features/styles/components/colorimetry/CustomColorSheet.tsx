import React, { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import Touchable from '@components/Touchable';
import useStylesTheme from '@hooks/useStylesTheme';
import { CUSTOM_PALETTE } from '../../colorimetry/drapeColors';

interface Props {
  onPick: (hex: string) => void;
  onClose: () => void;
}

/**
 * The drapes' "+" — zena opens the browser's colour input straight away;
 * natively there is none, so a palette of hues and neutrals takes its place.
 */
function CustomColorSheet({ onPick, onClose }: Props) {
  const sheetRef = useRef<BottomSheetHandle>(null);
  const { styles: s } = useStylesTheme();
  const { t } = useTranslation();

  return (
    <BottomSheet ref={sheetRef} onClose={onClose} backgroundColor={s.modalBackground}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: s.modalTitle }]}>{t('styles.drape.pickColor')}</Text>
        <View style={styles.grid}>
          {CUSTOM_PALETTE.map(hex => (
            <Touchable
              key={hex}
              onPress={() => sheetRef.current?.close(() => onPick(hex))}
              borderRadius={22}
              accessibilityLabel={hex}
              style={[styles.swatch, { backgroundColor: hex, borderColor: s.toolSwatchBorder }]}
            >
              <View />
            </Touchable>
          ))}
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24, paddingTop: 8, gap: 16 },
  title: { fontSize: 20, fontWeight: '700' },
  grid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center',
  },
  swatch: {
    width: 44, height: 44, borderRadius: 22, borderWidth: 1,
  },
});

export default CustomColorSheet;
