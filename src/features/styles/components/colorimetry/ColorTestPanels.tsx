import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import Touchable from '@components/Touchable';
import useStylesTheme from '@hooks/useStylesTheme';
import { CameraIcon, LockIcon } from '@assets/icons';
import { SavedDrapeColor } from '../../api/colorimetryApi';

interface ActionButtonProps {
  label: string;
  color: string;
  locked: boolean;
  onPress: () => void;
}

function ActionButton({
  label, color, locked, onPress,
}: ActionButtonProps) {
  const { styles: s } = useStylesTheme();
  return (
    <Touchable onPress={onPress} borderRadius={12} style={[styles.action, { backgroundColor: color }]}>
      <CameraIcon size={15} color={s.toolActionText} />
      <Text style={[styles.actionText, { color: s.toolActionText }]}>{label}</Text>
      {locked && <LockIcon size={13} color={s.toolActionText} />}
    </Touchable>
  );
}

/** The saved colours' dots in the collapsed header (zena: the first four). */
export function DrapeBadge({ colors }: { colors: SavedDrapeColor[] }) {
  const { styles: s } = useStylesTheme();
  if (colors.length === 0) return null;
  return (
    <View style={styles.badge}>
      {colors.slice(0, 4).map((color, i) => (
        <View
          key={color.id}
          style={[
            styles.badgeDot,
            i > 0 && styles.badgeDotOverlap,
            { backgroundColor: color.hex, borderColor: s.modalBackground },
          ]}
        />
      ))}
    </View>
  );
}

interface SavedColorSheetProps {
  color: SavedDrapeColor;
  onDelete: () => void;
  onClose: () => void;
}

/** A saved drape's analysis (zena's "Análisis del color" dialog). */
function SavedColorSheet({ color, onDelete, onClose }: SavedColorSheetProps) {
  const sheetRef = useRef<BottomSheetHandle>(null);
  const { styles: s } = useStylesTheme();
  const { t } = useTranslation();

  return (
    <BottomSheet ref={sheetRef} onClose={onClose} backgroundColor={s.modalBackground}>
      <View style={styles.sheet}>
        <Text style={[styles.sheetTitle, { color: s.modalTitle }]}>{t('styles.drape.savedTitle')}</Text>
        <View style={[styles.sheetSwatch, { backgroundColor: color.hex, borderColor: s.toolSwatchBorder }]} />
        <Text style={[styles.sheetName, { color: s.modalTitle }]}>{color.name}</Text>
        <Text style={[styles.sheetResult, { color: s.modalSubtitle, backgroundColor: s.creatorSlotEmptyBackground }]}>
          {color.result}
        </Text>
        <View style={styles.sheetButtons}>
          <Touchable
            onPress={() => sheetRef.current?.close(onDelete)}
            borderRadius={12}
            style={[styles.sheetBtn, { backgroundColor: s.buttonDanger, borderColor: s.buttonDangerBorder }]}
          >
            <Text style={[styles.sheetBtnText, { color: s.buttonDangerText }]}>{t('styles.actionDelete')}</Text>
          </Touchable>
          <Touchable
            onPress={() => sheetRef.current?.close()}
            borderRadius={12}
            style={[styles.sheetBtn, { backgroundColor: s.buttonSecondary, borderColor: s.buttonSecondaryBorder }]}
          >
            <Text style={[styles.sheetBtnText, { color: s.buttonSecondaryText }]}>{t('styles.drape.close')}</Text>
          </Touchable>
        </View>
      </View>
    </BottomSheet>
  );
}

interface DrapePanelProps {
  colors: SavedDrapeColor[];
  /** Free can't use the drapes (zena: standard or VIP). */
  locked: boolean;
  onOpen: () => void;
  onDelete: (id: string) => void;
}

/** "Paños virtuales" — the launcher plus the colours already tried. */
export function DrapePanel({
  colors, locked, onOpen, onDelete,
}: DrapePanelProps) {
  const { styles: s } = useStylesTheme();
  const { t } = useTranslation();
  const [viewing, setViewing] = useState<SavedDrapeColor | null>(null);

  return (
    <View>
      <ActionButton label={t('styles.drape.action')} color={s.drapeAccent} locked={locked} onPress={onOpen} />

      {colors.length > 0 ? (
        <View style={styles.saved}>
          <Text style={[styles.savedLabel, { color: s.toolEmptyText }]}>{t('styles.drape.savedLabel')}</Text>
          {/* With the name underneath: a bare circle doesn't say which colour it was. */}
          <View style={styles.savedGrid}>
            {colors.map(color => (
              <Touchable key={color.id} onPress={() => setViewing(color)} borderRadius={12} style={styles.savedItem}>
                <View style={[styles.savedSwatch, { backgroundColor: color.hex, borderColor: s.toolSwatchBorder }]} />
                <Text numberOfLines={1} style={[styles.savedName, { color: s.modalSubtitle }]}>{color.name}</Text>
              </Touchable>
            ))}
          </View>
        </View>
      ) : (
        <Text style={[styles.empty, { color: s.toolEmptyText }]}>{t('styles.drape.empty')}</Text>
      )}

      {viewing && (
        <SavedColorSheet
          color={viewing}
          onDelete={() => onDelete(viewing.id)}
          onClose={() => setViewing(null)}
        />
      )}
    </View>
  );
}

interface GarmentPanelProps {
  /** Only VIP can scan garments (zena). */
  locked: boolean;
  onOpen: () => void;
}

/** "Compatibilidad de prenda" — the launcher and how to use it. */
export function GarmentPanel({ locked, onOpen }: GarmentPanelProps) {
  const { styles: s } = useStylesTheme();
  const { t } = useTranslation();
  return (
    <View>
      <ActionButton label={t('styles.drape.garmentAction')} color={s.garmentAccent} locked={locked} onPress={onOpen} />
      <Text style={[styles.empty, { color: s.toolEmptyText }]}>{t('styles.drape.garmentHelp')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  action: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 12,
  },
  actionText: { fontSize: 14, fontWeight: '700' },
  badge: { flexDirection: 'row' },
  badgeDot: {
    width: 16, height: 16, borderRadius: 8, borderWidth: 2,
  },
  badgeDotOverlap: { marginLeft: -6 },
  saved: { marginTop: 16 },
  savedLabel: {
    fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8,
  },
  savedGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  savedItem: { width: '25%', padding: 4 },
  savedSwatch: {
    width: '100%', aspectRatio: 1, borderRadius: 12, borderWidth: 1,
  },
  savedName: { fontSize: 9, textAlign: 'center', marginTop: 4 },
  empty: {
    fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 12,
  },
  sheet: {
    padding: 24, paddingTop: 8, alignItems: 'center', gap: 12,
  },
  sheetTitle: { fontSize: 20, fontWeight: '700' },
  sheetSwatch: {
    width: 96, height: 96, borderRadius: 48, borderWidth: 4,
  },
  sheetName: { fontSize: 14, fontWeight: '700' },
  sheetResult: {
    alignSelf: 'stretch', fontSize: 14, lineHeight: 20, padding: 16, borderRadius: 16, overflow: 'hidden',
  },
  sheetButtons: { flexDirection: 'row', gap: 12, alignSelf: 'stretch', marginTop: 4 },
  sheetBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 12, borderWidth: 1,
  },
  sheetBtnText: { fontSize: 14, fontWeight: '700' },
});
