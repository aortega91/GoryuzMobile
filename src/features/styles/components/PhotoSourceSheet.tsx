import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import Touchable from '@components/Touchable';
import useStylesTheme from '@hooks/useStylesTheme';
import { CameraIcon, ImageIcon } from '@assets/icons';

export type PhotoSource = 'camera' | 'gallery';

interface PhotoSourceSheetProps {
  title: string;
  hint: string;
  /** Opens the picker. Resolves once it returns; the sheet then slides out. */
  onSelect: (source: PhotoSource) => Promise<void>;
  onClose: () => void;
}

/**
 * Camera-or-gallery choice for the avatar photos. The picker opens while the
 * sheet is still up (as in the closet's add sheet) and the sheet closes when
 * it returns: presenting the camera while a modal is still dismissing can fail
 * on iOS.
 */
function PhotoSourceSheet({
  title, hint, onSelect, onClose,
}: PhotoSourceSheetProps) {
  const sheetRef = useRef<BottomSheetHandle>(null);
  const { styles: s } = useStylesTheme();
  const { t } = useTranslation();
  const [isPicking, setIsPicking] = useState(false);

  const pick = async (source: PhotoSource) => {
    setIsPicking(true);
    try {
      await onSelect(source);
    } finally {
      sheetRef.current?.close();
    }
  };

  const options: { source: PhotoSource; label: string; Icon: typeof CameraIcon }[] = [
    { source: 'camera', label: t('styles.photoFromCamera'), Icon: CameraIcon },
    { source: 'gallery', label: t('styles.photoFromGallery'), Icon: ImageIcon },
  ];

  return (
    <BottomSheet ref={sheetRef} onClose={onClose} backgroundColor={s.modalBackground}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: s.modalTitle }]}>{title}</Text>
        <Text style={[styles.hint, { color: s.modalSubtitle }]}>{hint}</Text>

        <View style={styles.options}>
          {options.map(({ source, label, Icon }) => (
            <Touchable
              key={source}
              testID={`photoSource.${source}`}
              onPress={() => pick(source)}
              disabled={isPicking}
              borderRadius={14}
              style={[
                styles.option,
                { backgroundColor: s.buttonSecondary, borderColor: s.buttonSecondaryBorder },
                isPicking && styles.disabled,
              ]}
            >
              <Icon size={32} color={s.buttonPrimary} />
              <Text style={[styles.optionLabel, { color: s.modalTitle }]}>{label}</Text>
            </Touchable>
          ))}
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
  hint: {
    fontSize: 14,
    lineHeight: 20,
  },
  options: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 20,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  optionLabel: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.6,
  },
});

export default PhotoSourceSheet;
