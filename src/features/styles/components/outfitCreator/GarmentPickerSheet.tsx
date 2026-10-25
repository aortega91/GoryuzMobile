import React, { useMemo, useRef, useState } from 'react';
import {
  ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import AuthedImage from '@components/AuthedImage';
import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import Touchable from '@components/Touchable';
import useStylesTheme from '@hooks/useStylesTheme';
import {
  CheckIcon, CloseIcon, SearchIcon, ShirtIcon,
} from '@assets/icons';
import { ClothingItem } from '@features/collection/types';

interface GarmentPickerSheetProps {
  categoryLabel: string;
  items: ClothingItem[];
  /** What is already worn in this category. */
  selectedIds: string[];
  /** Accessories take several; every other category, one. */
  multiple: boolean;
  onClose: () => void;
  onToggle: (item: ClothingItem) => void;
  onClear: () => void;
}

const SHEET_PADDING = 24;
const COLUMNS = 3;
const GAP = 10;
/** The search box only earns its place on a long list (zena: more than 8). */
const SEARCH_THRESHOLD = 8;

/**
 * Pick a garment for one category — port of zena's GarmentPickerSheet. In
 * single-garment categories choosing closes the sheet (nothing else to
 * decide); for accessories it stays open to add several in one go.
 */
function GarmentPickerSheet({
  categoryLabel, items, selectedIds, multiple, onClose, onToggle, onClear,
}: GarmentPickerSheetProps) {
  const sheetRef = useRef<BottomSheetHandle>(null);
  const { styles: s } = useStylesTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const tile = (width - SHEET_PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS;

  const visible = useMemo(
    () => items.filter(item => item.name.toLowerCase().includes(query.trim().toLowerCase())),
    [items, query],
  );

  const choose = (item: ClothingItem) => {
    if (multiple) {
      onToggle(item);
      return;
    }
    sheetRef.current?.close(() => onToggle(item));
  };

  const clear = () => {
    if (multiple) {
      onClear();
      return;
    }
    sheetRef.current?.close(onClear);
  };

  return (
    <BottomSheet ref={sheetRef} onClose={onClose} backgroundColor={s.modalBackground}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <ShirtIcon size={20} color={s.buttonPrimary} />
          <Text style={[styles.title, { color: s.modalTitle }]}>{categoryLabel}</Text>
        </View>
        <Text style={[styles.hint, { color: s.modalSubtitle }]}>
          {multiple ? t('styles.pickerMultipleHint') : t('styles.pickerSingleHint')}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {items.length === 0 ? (
          <View style={styles.empty}>
            <ShirtIcon size={36} color={s.emptyIcon} />
            <Text style={[styles.emptyText, { color: s.modalSubtitle }]}>{t('styles.pickerEmpty')}</Text>
          </View>
        ) : (
          <>
            {items.length > SEARCH_THRESHOLD && (
              <View
                style={[
                  styles.search,
                  { backgroundColor: s.modalInputBackground, borderColor: s.modalInputBorder },
                ]}
              >
                <SearchIcon size={16} color={s.modalInputPlaceholder} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('collection.searchPlaceholder')}
                  placeholderTextColor={s.modalInputPlaceholder}
                  style={[styles.searchInput, { color: s.modalInputText }]}
                  returnKeyType="search"
                />
              </View>
            )}

            <View style={styles.grid}>
              {visible.map(item => {
                const isOn = selectedIds.includes(item.id);
                return (
                  <Touchable
                    key={item.id}
                    onPress={() => choose(item)}
                    borderRadius={12}
                    style={[
                      styles.tile,
                      { width: tile, borderColor: isOn ? s.creatorSlotChosenBorder : s.closetItemBorder },
                    ]}
                  >
                    <View style={[styles.tileImageBox, { height: tile, backgroundColor: s.closetItemBackground }]}>
                      {item.imageData ? (
                        <AuthedImage data={item.imageData} style={styles.tileImage} resizeMode="contain" />
                      ) : (
                        <ShirtIcon size={20} color={s.emptyIcon} />
                      )}
                    </View>
                    <Text style={[styles.tileName, { color: s.modalTitle }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    {isOn && (
                      <View style={[styles.check, { backgroundColor: s.creatorCheckOn }]}>
                        <CheckIcon size={12} color={s.toneOnColor} strokeWidth={3} />
                      </View>
                    )}
                  </Touchable>
                );
              })}
            </View>

            {visible.length === 0 && (
              <Text style={[styles.noResults, { color: s.modalSubtitle }]}>{t('styles.pickerNoResults')}</Text>
            )}
          </>
        )}
      </ScrollView>

      {selectedIds.length > 0 && (
        <View style={styles.footer}>
          <Touchable onPress={clear} borderRadius={12} style={styles.clearBtn}>
            <CloseIcon size={16} color={s.buttonDangerText} />
            <Text style={[styles.clearText, { color: s.buttonDangerText }]}>{t('styles.pickerClear')}</Text>
          </Touchable>
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: SHEET_PADDING,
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
    paddingHorizontal: SHEET_PADDING,
    paddingBottom: 16,
    gap: 12,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
  },
  tile: {
    borderRadius: 12,
    borderWidth: 2,
    overflow: 'hidden',
  },
  tileImageBox: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  tileImage: {
    width: '100%',
    height: '100%',
  },
  tileName: {
    fontSize: 10,
    fontWeight: '600',
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noResults: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 20,
  },
  footer: {
    paddingHorizontal: SHEET_PADDING,
    paddingTop: 8,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  clearText: {
    fontSize: 15,
    fontWeight: '600',
  },
});

export default GarmentPickerSheet;
