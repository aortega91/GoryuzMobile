import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';

import Touchable from '@components/Touchable';
import BottomSheet from '@components/BottomSheet';
import useHomeTheme from '@hooks/useHomeTheme';
import { RootState } from '@utilities/store';
import { logError } from '@utilities/crashlytics';
import {
  CheckIcon,
  LockIcon,
  PaletteIcon,
  PlaneIcon,
  PlusCircleIcon,
  PlusIcon,
  ShirtIcon,
  SparklesIcon,
  StarIcon,
  TagIcon,
  UserIcon,
} from '@assets/icons';

type IconComponent = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export type ShortcutKey =
  | 'addItems'
  | 'avatar'
  | 'colorimetry'
  | 'newTrip'
  | 'sellItem'
  | 'myLooks'
  | 'stylePrompt'
  | 'closet';

const CATALOG: { key: ShortcutKey; Icon: IconComponent }[] = [
  { key: 'avatar', Icon: UserIcon },
  { key: 'colorimetry', Icon: PaletteIcon },
  { key: 'newTrip', Icon: PlaneIcon },
  { key: 'sellItem', Icon: TagIcon },
  { key: 'myLooks', Icon: StarIcon },
  { key: 'addItems', Icon: PlusCircleIcon },
  { key: 'stylePrompt', Icon: SparklesIcon },
  { key: 'closet', Icon: ShirtIcon },
];

const DEFAULT_SHORTCUTS: ShortcutKey[] = ['avatar', 'colorimetry', 'newTrip', 'sellItem', 'myLooks'];
const isShortcutKey = (k: unknown): k is ShortcutKey => CATALOG.some(c => c.key === k);

interface Props {
  onSelect: (key: ShortcutKey) => void;
  /** `newTrip` lives in the Agenda: locked without it. */
  agendaAllowed: boolean;
  onLocked: () => void;
}

/**
 * The user's own shortcuts, in place of "first steps" once its reward is
 * claimed. Saved on the device for now (zena has no field for them yet).
 */
function ShortcutsGrid({ onSelect, agendaAllowed, onLocked }: Props) {
  const { t } = useTranslation();
  const h = useHomeTheme().home;
  const userId = useSelector((state: RootState) => state.profile?.data?.id);
  const storageKey = `home.shortcuts.${userId ?? 'anon'}`;

  const [keys, setKeys] = useState<ShortcutKey[]>(DEFAULT_SHORTCUTS);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(storageKey)
      .then(raw => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setKeys(parsed.filter(isShortcutKey));
      })
      .catch(err => logError(err, 'ShortcutsGrid.load'));
  }, [storageKey]);

  const toggle = (key: ShortcutKey) => {
    setKeys(prev => {
      const next = prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key];
      AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(err => logError(err, 'ShortcutsGrid.save'));
      return next;
    });
  };

  const isLocked = (key: ShortcutKey) => key === 'newTrip' && !agendaAllowed;
  const chosen = CATALOG.filter(c => keys.includes(c.key)).sort((a, b) => keys.indexOf(a.key) - keys.indexOf(b.key));

  return (
    <View style={styles.root}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: h.panelTitle }]}>{t('home.shortcutsTitle')}</Text>
        <Touchable onPress={() => setEditing(true)} borderRadius={8} style={styles.edit}>
          <Text style={[styles.editText, { color: h.linkText }]}>{t('home.edit')}</Text>
        </Touchable>
      </View>

      <View style={styles.grid}>
        {chosen.map(({ key, Icon }) => (
          <Touchable
            key={key}
            onPress={() => (isLocked(key) ? onLocked() : onSelect(key))}
            borderRadius={14}
            style={[styles.tile, { backgroundColor: h.shortcutBackground, borderColor: h.shortcutBorder }]}
          >
            <View style={styles.tileTop}>
              <Icon size={20} color={h.planDot} />
              {isLocked(key) && (
                <View style={[styles.lock, { backgroundColor: h.lockBadgeBackground }]}>
                  <LockIcon size={10} color={h.lockBadgeIcon} strokeWidth={2.6} />
                </View>
              )}
            </View>
            <Text style={[styles.tileText, { color: h.shortcutText }]} numberOfLines={2}>
              {t(`home.shortcut_${key}`)}
            </Text>
          </Touchable>
        ))}
        <Touchable
          onPress={() => setEditing(true)}
          borderRadius={14}
          style={[styles.tile, styles.addTile, { borderColor: h.shortcutAddBorder }]}
        >
          <PlusIcon size={20} color={h.linkText} />
          <Text style={[styles.addText, { color: h.linkText }]}>{t('home.addShortcut')}</Text>
        </Touchable>
      </View>

      {editing && (
        <BottomSheet onClose={() => setEditing(false)} backgroundColor={h.panelBackground}>
          <ScrollView contentContainerStyle={styles.sheet}>
            <Text style={[styles.sheetTitle, { color: h.panelTitle }]}>{t('home.shortcutsEditTitle')}</Text>
            <Text style={[styles.sheetHint, { color: h.panelMuted }]}>{t('home.shortcutsEditHint')}</Text>
            {CATALOG.map(({ key, Icon }) => {
              const on = keys.includes(key);
              return (
                <Touchable
                  key={key}
                  onPress={() => toggle(key)}
                  borderRadius={12}
                  style={[styles.option, { borderColor: h.panelBorder }]}
                  accessibilityState={{ selected: on }}
                >
                  <Icon size={20} color={h.planDot} />
                  <Text style={[styles.optionText, { color: h.panelTitle }]}>{t(`home.shortcut_${key}`)}</Text>
                  {isLocked(key) && <LockIcon size={14} color={h.panelMuted} />}
                  <View
                    style={[
                      styles.check,
                      { borderColor: on ? h.selectedDayBackground : h.panelBorder },
                      on && { backgroundColor: h.selectedDayBackground },
                    ]}
                  >
                    {on && <CheckIcon size={14} color={h.selectedDayText} strokeWidth={3} />}
                  </View>
                </Touchable>
              );
            })}
          </ScrollView>
        </BottomSheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  edit: {
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  editText: {
    fontSize: 12,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tile: {
    width: '31.5%',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  tileTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  lock: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileText: {
    fontSize: 12,
    fontWeight: '600',
  },
  addTile: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderStyle: 'dashed',
    borderWidth: 1.5,
  },
  addText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  sheet: {
    padding: 20,
    gap: 10,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  sheetHint: {
    fontSize: 13,
    marginBottom: 4,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  optionText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default ShortcutsGrid;
