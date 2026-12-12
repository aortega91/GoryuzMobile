import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import Touchable from '@components/Touchable';
import BottomSheet from '@components/BottomSheet';
import useHomeTheme from '@hooks/useHomeTheme';
import { AppDispatch, RootState } from '@utilities/store';
import { logError } from '@utilities/crashlytics';
import toast from '@utilities/toast';
import {
  BotIcon,
  CheckIcon,
  FramePersonIcon,
  LockIcon,
  MessageIcon,
  PaletteIcon,
  PenLineIcon,
  PlaneIcon,
  PlusIcon,
  ScissorsIcon,
  ShirtIcon,
  StarIcon,
  TagIcon,
  UsersIcon,
  Wand2Icon,
} from '@assets/icons';
import { updateProfile } from '@features/profile/api/profileUpdateApi';
import { updateProfileLocally } from '../profileSlice';
import {
  HOME_SHORTCUT_KEYS,
  HomeShortcutKey,
  MAX_HOME_SHORTCUTS,
  normalizeHomeShortcuts,
} from '../homeShortcuts';

type IconComponent = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/** Same glyphs as zena `HomeShortcuts.tsx`. */
const ICONS: Record<HomeShortcutKey, IconComponent> = {
  avatar: FramePersonIcon,
  colorimetry: PaletteIcon,
  newTrip: PlaneIcon,
  sellItem: TagIcon,
  myLooks: StarIcon,
  closet: ShirtIcon,
  createOutfit: Wand2Icon,
  beauty: ScissorsIcon,
  stylistChat: BotIcon,
  friends: UsersIcon,
  messages: MessageIcon,
  stylePrompt: PenLineIcon,
};

export type ShortcutGate = 'agenda' | 'beauty';

/** Which shortcuts depend on a plan permission (zena `gate`). */
const GATES: Partial<Record<HomeShortcutKey, ShortcutGate>> = {
  newTrip: 'agenda',
  beauty: 'beauty',
};

interface Props {
  onSelect: (key: HomeShortcutKey) => void;
  isGateOpen: (gate: ShortcutGate) => boolean;
  onLocked: (gate: ShortcutGate) => void;
}

/**
 * The user's own shortcuts, in place of "first steps" once its reward is
 * claimed. Saved in her account (`homeShortcuts`), so they follow her between
 * the app and the web.
 */
function ShortcutsGrid({ onSelect, isGateOpen, onLocked }: Props) {
  const { t } = useTranslation();
  const h = useHomeTheme().home;
  const dispatch = useDispatch<AppDispatch>();
  const saved = useSelector((state: RootState) => state.profile?.data?.homeShortcuts);
  const keys = normalizeHomeShortcuts(saved);
  const [editing, setEditing] = useState(false);

  const save = (next: HomeShortcutKey[]) => {
    const previous = saved;
    dispatch(updateProfileLocally({ homeShortcuts: next }));
    updateProfile({ homeShortcuts: next }).catch(err => {
      logError(err, 'ShortcutsGrid.save');
      dispatch(updateProfileLocally({ homeShortcuts: previous ?? null }));
      toast.error(t('home.shortcutsSaveError'));
    });
  };

  const toggle = (key: HomeShortcutKey) => {
    if (keys.includes(key)) {
      save(keys.filter(k => k !== key));
      return;
    }
    if (keys.length >= MAX_HOME_SHORTCUTS) {
      toast.info(t('home.shortcutsLimit', { max: MAX_HOME_SHORTCUTS }));
      return;
    }
    save([...keys, key]);
  };

  const gateOf = (key: HomeShortcutKey) => GATES[key];
  const isLocked = (key: HomeShortcutKey) => {
    const gate = gateOf(key);
    return !!gate && !isGateOpen(gate);
  };
  const press = (key: HomeShortcutKey) => {
    const gate = gateOf(key);
    if (gate && !isGateOpen(gate)) onLocked(gate);
    else onSelect(key);
  };

  return (
    <View style={styles.root}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: h.panelTitle }]}>{t('home.shortcutsTitle')}</Text>
        <Touchable onPress={() => setEditing(true)} borderRadius={8} style={styles.edit}>
          <Text style={[styles.editText, { color: h.linkText }]}>{t('home.edit')}</Text>
        </Touchable>
      </View>

      <View style={styles.grid}>
        {keys.map(key => {
          const Icon = ICONS[key];
          return (
            <Touchable
              key={key}
              onPress={() => press(key)}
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
          );
        })}
        {keys.length < MAX_HOME_SHORTCUTS && (
          <Touchable
            onPress={() => setEditing(true)}
            borderRadius={14}
            style={[styles.tile, styles.addTile, { borderColor: h.shortcutAddBorder }]}
          >
            <PlusIcon size={20} color={h.linkText} />
            <Text style={[styles.addText, { color: h.linkText }]}>{t('home.addShortcut')}</Text>
          </Touchable>
        )}
      </View>

      {editing && (
        <BottomSheet onClose={() => setEditing(false)} backgroundColor={h.panelBackground}>
          <ScrollView contentContainerStyle={styles.sheet}>
            <Text style={[styles.sheetTitle, { color: h.panelTitle }]}>{t('home.shortcutsEditTitle')}</Text>
            <Text style={[styles.sheetHint, { color: h.panelMuted }]}>
              {t('home.shortcutsEditHint', { max: MAX_HOME_SHORTCUTS })}
            </Text>
            {HOME_SHORTCUT_KEYS.map(key => {
              const Icon = ICONS[key];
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
