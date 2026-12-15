import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator, Modal, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';

import AuthedImage from '@components/AuthedImage';
import Touchable from '@components/Touchable';
import useStylesTheme from '@hooks/useStylesTheme';
import usePlanAccess from '@hooks/usePlanAccess';
import {
  ArrowLeftIcon,
  ChevronDownIcon,
  FootprintsIcon,
  PackageIcon,
  PencilIcon,
  PersonStandingIcon,
  SaveIcon,
  ShirtIcon,
  SparklesIcon,
  UserPlusIcon,
  Wand2Icon,
} from '@assets/icons';
import { ClothingCategory, ClothingItem } from '@features/collection/types';
import { UserProfile } from '@features/home/api/profileApi';
import { loadProfile } from '@features/home/profileSlice';
import { Occasion } from '@features/schedule/types';
import { logError } from '@utilities/crashlytics';
import { AppDispatch } from '@utilities/store';
import { isHandledByBridge } from '@utilities/outOfGems';
import { reportHandled } from '@utilities/errorReport';
import { asDataUrl, combineOutfit, completeOutfit } from '../api/stylesGenerateApi';
import GarmentPickerSheet from './outfitCreator/GarmentPickerSheet';
import CompleteLookSheet, { CompletableSlot } from './outfitCreator/CompleteLookSheet';
import OccasionSheet, { occasionLabelKey } from './outfitCreator/OccasionSheet';

type IconComponent = React.ComponentType<{ size?: number; color?: string }>;

/** Accessories take several; every other category, one garment. */
const ACCESSORIES: ClothingCategory = 'Accessories';

const CATEGORIES: { id: ClothingCategory; Icon: IconComponent }[] = [
  { id: 'Tops', Icon: ShirtIcon },
  { id: 'Bottoms', Icon: PackageIcon },
  { id: 'One-Pieces', Icon: PersonStandingIcon },
  { id: 'Outerwear', Icon: ShirtIcon },
  { id: 'Footwear', Icon: FootprintsIcon },
  { id: ACCESSORIES, Icon: SparklesIcon },
];

interface Props {
  closetItems: ClothingItem[];
  closetLoading: boolean;
  saving: boolean;
  profile: UserProfile | null;
  onClose: () => void;
  /** `imageData` is the generated try-on, when there is one. */
  onSave: (name: string, itemIds: string[], imageData?: string) => void;
  /** Goes to the Avatar submodule, where the avatar is created. */
  onGoToAvatar: () => void;
}

/**
 * Manual outfit builder — port of zena `OutfitCreatorView`.
 *
 * The avatar leads the screen: it is what the user wants to look at while
 * putting the look together. Categories live in a narrow column on the left
 * and each one shows the chosen garment instead of its icon, so the selection
 * reads at a glance without lists or counters.
 */
function ManualOutfitCreator({
  closetItems, closetLoading, saving, profile, onClose, onSave, onGoToAvatar,
}: Props) {
  const { t, i18n } = useTranslation();
  const { styles: s } = useStylesTheme();
  const dispatch = useDispatch<AppDispatch>();

  const locale = i18n.language === 'es' ? 'es-ES' : i18n.language === 'pt' ? 'pt-BR' : 'en-US';
  const [outfitName, setOutfitName] = useState(
    () => `${t('styles.outfitForDate')} ${new Date().toLocaleDateString(locale)}`,
  );
  const [nameFocused, setNameFocused] = useState(false);
  /** One garment per category; for accessories, several. */
  const [selection, setSelection] = useState<Partial<Record<ClothingCategory, ClothingItem[]>>>({});
  const [openCategory, setOpenCategory] = useState<ClothingCategory | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [advice, setAdvice] = useState<string | null>(null);
  const [occasion, setOccasion] = useState<Occasion>('casual');
  const [showOccasions, setShowOccasions] = useState(false);
  const [isAdvising, setIsAdvising] = useState(false);
  const [isCompleteOpen, setIsCompleteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedItems = useMemo(() => Object.values(selection).flat() as ClothingItem[], [selection]);
  // The generated avatar first; the uploaded photo only until there is one (zena).
  const avatarImage = profile?.avatarImage || profile?.bodyImage || '';
  // `useAvatarGeneration` arrives null until touched: only an explicit true counts.
  const { isAllowed } = usePlanAccess();
  const avatarEnabled = isAllowed('combineOutfit') && profile?.useAvatarGeneration === true;
  const busy = saving || isRendering || isAdvising;

  const byCategory = useMemo(() => {
    const grouped: Partial<Record<ClothingCategory, ClothingItem[]>> = {};
    closetItems.forEach(item => {
      grouped[item.category] = [...(grouped[item.category] ?? []), item];
    });
    return grouped;
  }, [closetItems]);

  const categoryLabel = (category: ClothingCategory) =>
    t(`collection.category${category.replace(/[- ]/g, '')}`);

  const toggle = (category: ClothingCategory, item: ClothingItem) => {
    // Changing a garment invalidates the generated image: showing it with the
    // new selection would lie about what is on screen.
    setPreview(null);
    setSelection(prev => {
      const current = prev[category] ?? [];
      if (category !== ACCESSORIES) {
        return { ...prev, [category]: current[0]?.id === item.id ? [] : [item] };
      }
      return {
        ...prev,
        [category]: current.some(i => i.id === item.id)
          ? current.filter(i => i.id !== item.id)
          : [...current, item],
      };
    });
  };

  const clearCategory = (category: ClothingCategory) => {
    setPreview(null);
    setSelection(prev => ({ ...prev, [category]: [] }));
  };

  const handleRender = async () => {
    if (!avatarImage || selectedItems.length === 0) return;
    setIsRendering(true);
    setError(null);
    try {
      const b64 = await combineOutfit({ items: selectedItems, avatarImage });
      setPreview(asDataUrl(b64));
      dispatch(loadProfile());
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)), 'ManualOutfitCreator.render');
      if (!isHandledByBridge(err)) setError(reportHandled(err, t('styles.tryOnError'), 'combineOutfit'));
    } finally {
      setIsRendering(false);
    }
  };

  /**
   * Fills the gaps the user ticked, for the chosen occasion. Only garments
   * from those gaps are candidates: what the user already picked is theirs and
   * is never swapped behind their back.
   */
  const handleAdvise = async (slotIds: string[]) => {
    const candidates = closetItems.filter(item => slotIds.includes(item.category));
    if (candidates.length === 0) return;

    setIsAdvising(true);
    setError(null);
    try {
      const result = await completeOutfit({
        occasion: t(occasionLabelKey(occasion)),
        garments: selectedItems.map(g => ({ name: g.name, category: g.category })),
        candidates: candidates.map(c => ({ id: c.id, name: c.name, category: c.category })),
      });
      dispatch(loadProfile());

      const chosen = closetItems.filter(item => result.ids.includes(item.id));
      if (chosen.length > 0) {
        setPreview(null);
        setSelection(prev => {
          const next = { ...prev };
          chosen.forEach(item => {
            const current = next[item.category] ?? [];
            next[item.category] = item.category === ACCESSORIES ? [...current, item].slice(0, 3) : [item];
          });
          return next;
        });
      }
      setAdvice(result.reason || null);
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)), 'ManualOutfitCreator.advise');
      if (!isHandledByBridge(err)) setError(reportHandled(err, t('styles.creatorAdviseError'), 'garmentCompatibility'));
    } finally {
      setIsAdvising(false);
    }
  };

  const handleSave = () => {
    const name = outfitName.trim();
    if (!name) {
      setError(t('styles.creatorNameRequired'));
      return;
    }
    if (selectedItems.length === 0) return;
    // Without a generated image only the garments are saved, and the grid
    // draws them as a collage.
    onSave(name, selectedItems.map(item => item.id), preview ?? undefined);
  };

  /** Gaps that can still be filled, with what the closet has for each. */
  const openSlots: CompletableSlot[] = CATEGORIES.filter(({ id }) => {
    const chosen = selection[id] ?? [];
    const available = byCategory[id]?.length ?? 0;
    return available > 0 && (id === ACCESSORIES ? chosen.length < 2 : chosen.length === 0);
  }).map(({ id, Icon }) => ({
    id,
    label: categoryLabel(id),
    Icon,
    available: byCategory[id]?.length ?? 0,
  }));

  const renderStage = () => {
    if (preview) {
      return <AuthedImage data={preview} style={styles.stageImage} resizeMode="contain" />;
    }
    if (!avatarImage) {
      return (
        <View style={styles.noAvatar}>
          <UserPlusIcon size={36} color={s.emptyIcon} />
          <Text style={[styles.noAvatarTitle, { color: s.modalTitle }]}>{t('styles.creatorNoAvatarTitle')}</Text>
          <Text style={[styles.noAvatarBody, { color: s.modalSubtitle }]}>{t('styles.creatorNoAvatarBody')}</Text>
          <Touchable
            onPress={onGoToAvatar}
            borderRadius={12}
            style={[styles.noAvatarBtn, { backgroundColor: s.buttonPrimary }]}
          >
            <UserPlusIcon size={15} color={s.buttonPrimaryText} />
            <Text style={[styles.noAvatarBtnText, { color: s.buttonPrimaryText }]}>{t('styles.avatarCreate')}</Text>
          </Touchable>
        </View>
      );
    }
    return (
      <>
        <AuthedImage data={avatarImage} style={[styles.stageImage, styles.stageAvatar]} resizeMode="contain" />
        {/* On the avatar until the first render: that is where the user looks
            while building, and it shows the result has to be asked for. */}
        {avatarEnabled && (
          <Touchable
            onPress={handleRender}
            disabled={selectedItems.length === 0 || busy}
            borderRadius={16}
            style={[
              styles.stageTryOn,
              { backgroundColor: s.creatorTryOnBackground },
              (selectedItems.length === 0 || busy) && styles.disabled,
            ]}
          >
            <PersonStandingIcon size={16} color={s.creatorTryOnText} />
            <Text style={[styles.stageTryOnText, { color: s.creatorTryOnText }]}>
              {selectedItems.length === 0 ? t('styles.creatorPickToTryOn') : t('styles.creatorTryOn')}
            </Text>
          </Touchable>
        )}
      </>
    );
  };

  const renderBody = () => {
    if (closetLoading) {
      return (
        <View style={styles.center}>
          <ActivityIndicator color={s.buttonPrimary} />
        </View>
      );
    }
    if (closetItems.length === 0) {
      return (
        <View style={styles.center}>
          <ShirtIcon size={52} color={s.emptyIcon} />
          <Text style={[styles.emptyTitle, { color: s.emptyText }]}>{t('styles.creatorEmptyTitle')}</Text>
          <Text style={[styles.emptySubtitle, { color: s.emptySubtitle }]}>{t('styles.creatorEmptySubtitle')}</Text>
        </View>
      );
    }

    return (
      <>
        <View style={styles.main}>
          {/* Category column: each slot shows what it is wearing. They share
              the available height so all six are always in view. */}
          <View style={styles.slots}>
            {CATEGORIES.map(({ id, Icon }) => {
              const items = selection[id] ?? [];
              const available = byCategory[id]?.length ?? 0;
              const chosen = items[0];
              return (
                <Touchable
                  key={id}
                  onPress={() => setOpenCategory(id)}
                  disabled={available === 0 || busy}
                  borderRadius={16}
                  accessibilityLabel={categoryLabel(id)}
                  style={[
                    styles.slot,
                    chosen
                      ? { backgroundColor: s.creatorSlotChosenBackground, borderColor: s.creatorSlotChosenBorder }
                      : [styles.slotEmpty, { backgroundColor: s.creatorSlotEmptyBackground, borderColor: s.creatorSlotEmptyBorder }],
                    available === 0 && styles.slotUnavailable,
                  ]}
                >
                  {chosen?.imageData ? (
                    <AuthedImage data={chosen.imageData} style={styles.slotImage} resizeMode="contain" />
                  ) : (
                    <>
                      <Icon size={22} color={s.creatorSlotEmptyText} />
                      <Text style={[styles.slotLabel, { color: s.creatorSlotEmptyText }]} numberOfLines={2}>
                        {categoryLabel(id)}
                      </Text>
                    </>
                  )}
                  {/* Accessories can be several: they are counted. */}
                  {items.length > 1 && (
                    <View style={[styles.slotCount, { backgroundColor: s.creatorSlotCountBackground }]}>
                      <Text style={[styles.slotCountText, { color: s.creatorSlotCountText }]}>{items.length}</Text>
                    </View>
                  )}
                </Touchable>
              );
            })}
          </View>

          {/* The avatar leads: it is what is looked at while building. */}
          <View style={styles.stageColumn}>
            <View style={[styles.stage, { backgroundColor: s.avatarFrameBackground, borderColor: s.avatarFrameBorder }]}>
              {renderStage()}
              {isRendering && (
                <View style={[StyleSheet.absoluteFill, styles.overlay, { backgroundColor: s.imageLoadingOverlay }]}>
                  <ActivityIndicator size="large" color={s.buttonPrimary} />
                  <Text style={[styles.overlayText, { color: s.buttonPrimary }]}>{t('styles.creatorRendering')}</Text>
                </View>
              )}
            </View>

            {advice && (
              <Text style={[styles.note, { backgroundColor: s.creatorAdviceBackground, color: s.creatorAdviceText }]}>
                {advice}
              </Text>
            )}
            {error && (
              <Text style={[styles.note, { backgroundColor: s.creatorErrorBackground, color: s.creatorErrorText }]}>
                {error}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.actions}>
          {/* The occasion sits next to the buttons that use it: it is their
              only parameter. */}
          <Touchable
            onPress={() => setShowOccasions(true)}
            disabled={busy}
            borderRadius={16}
            accessibilityLabel={t('styles.occasionLabel')}
            style={[
              styles.occasion,
              { backgroundColor: s.modalInputBackground, borderColor: s.modalInputBorder },
              busy && styles.disabled,
            ]}
          >
            <Text style={[styles.occasionText, { color: s.modalInputText }]}>{t(occasionLabelKey(occasion))}</Text>
            <ChevronDownIcon size={16} color={s.modalInputPlaceholder} />
          </Touchable>

          <View style={styles.actionRow}>
            <Touchable
              onPress={() => setIsCompleteOpen(true)}
              disabled={openSlots.length === 0 || busy}
              borderRadius={12}
              style={[
                styles.actionBtn,
                styles.outlineBtn,
                { borderColor: s.creatorOutlineBorder, backgroundColor: s.modalBackground },
                (openSlots.length === 0 || busy) && styles.disabled,
              ]}
            >
              {isAdvising ? (
                <ActivityIndicator size="small" color={s.creatorOutlineText} />
              ) : (
                <Wand2Icon size={15} color={s.creatorOutlineText} />
              )}
              <Text style={[styles.actionText, { color: s.creatorOutlineText }]} numberOfLines={1}>
                {t('styles.creatorAdvise')}
              </Text>
            </Touchable>

            {avatarEnabled && !!avatarImage && !!preview && (
              <Touchable
                onPress={handleRender}
                disabled={selectedItems.length === 0 || busy}
                borderRadius={12}
                style={[
                  styles.actionBtn,
                  { backgroundColor: s.creatorTryOnBackground },
                  (selectedItems.length === 0 || busy) && styles.disabled,
                ]}
              >
                <PersonStandingIcon size={15} color={s.creatorTryOnText} />
                <Text style={[styles.actionText, { color: s.creatorTryOnText }]} numberOfLines={1}>
                  {t('styles.creatorTryOn')}
                </Text>
              </Touchable>
            )}
          </View>

          {/* The Avatar switch rules: off means no preview, rather than
              charging for one behind that preference. */}
          {!!avatarImage && !avatarEnabled && (
            <Touchable onPress={onGoToAvatar} borderRadius={8} style={styles.avatarDisabled}>
              <Text style={[styles.avatarDisabledText, { color: s.modalSubtitle }]}>
                {t('styles.creatorAvatarDisabled')}
              </Text>
            </Touchable>
          )}

          <Touchable
            onPress={handleSave}
            disabled={busy || selectedItems.length === 0}
            borderRadius={12}
            style={[
              styles.saveBtn,
              { backgroundColor: s.buttonPrimary },
              (busy || selectedItems.length === 0) && styles.disabled,
            ]}
          >
            {saving ? (
              <ActivityIndicator size="small" color={s.buttonPrimaryText} />
            ) : (
              <SaveIcon size={18} color={s.buttonPrimaryText} />
            )}
            <Text style={[styles.saveText, { color: s.buttonPrimaryText }]}>
              {saving ? t('styles.creatorSaving') : t('styles.creatorSave')}
            </Text>
          </Touchable>
        </View>
      </>
    );
  };

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={busy ? undefined : onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: s.background }]} edges={['top', 'bottom']}>
        {/* The name is the header: one line less of chrome is one line more of
            avatar. Pencil + dashed underline so it reads as editable. */}
        <View style={styles.header}>
          <Touchable
            onPress={onClose}
            disabled={busy}
            hitSlop={{
              top: 8, bottom: 8, left: 8, right: 8,
            }}
            borderRadius={20}
            accessibilityLabel={t('common.cancel')}
          >
            <ArrowLeftIcon size={22} color={s.headerTitle} />
          </Touchable>
          <View
            style={[
              styles.nameField,
              nameFocused
                ? [styles.nameFieldFocused, { borderColor: s.creatorNameUnderlineActive }]
                : { borderColor: s.creatorNameUnderline },
            ]}
          >
            <TextInput
              value={outfitName}
              onChangeText={setOutfitName}
              onFocus={() => setNameFocused(true)}
              onBlur={() => setNameFocused(false)}
              placeholder={t('styles.creatorNamePlaceholder')}
              placeholderTextColor={s.creatorInputPlaceholder}
              accessibilityLabel={t('styles.creatorNamePlaceholder')}
              editable={!busy}
              maxLength={80}
              returnKeyType="done"
              style={[styles.nameInput, { color: s.headerTitle }]}
            />
            <PencilIcon size={15} color={nameFocused ? s.creatorNameUnderlineActive : s.creatorNameIcon} />
          </View>
        </View>

        {renderBody()}
      </SafeAreaView>

      {openCategory && (
        <GarmentPickerSheet
          categoryLabel={categoryLabel(openCategory)}
          items={byCategory[openCategory] ?? []}
          selectedIds={(selection[openCategory] ?? []).map(item => item.id)}
          multiple={openCategory === ACCESSORIES}
          onClose={() => setOpenCategory(null)}
          onToggle={item => toggle(openCategory, item)}
          onClear={() => clearCategory(openCategory)}
        />
      )}
      {isCompleteOpen && (
        <CompleteLookSheet
          slots={openSlots}
          onClose={() => setIsCompleteOpen(false)}
          onConfirm={handleAdvise}
        />
      )}
      {showOccasions && (
        <OccasionSheet value={occasion} onChange={setOccasion} onClose={() => setShowOccasions(false)} />
      )}
    </Modal>
  );
}

const SLOT_COLUMN_WIDTH = 68;

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
  },
  nameField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
  },
  nameFieldFocused: {
    borderStyle: 'solid',
  },
  nameInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    paddingVertical: 4,
  },
  center: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40, gap: 12,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  emptySubtitle: { fontSize: 13, textAlign: 'center' },
  main: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
  },
  slots: {
    width: SLOT_COLUMN_WIDTH,
    gap: 6,
  },
  slot: {
    flex: 1,
    minHeight: 0,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    overflow: 'visible',
  },
  slotEmpty: {
    borderStyle: 'dashed',
  },
  slotUnavailable: {
    opacity: 0.3,
  },
  slotImage: {
    width: '88%',
    height: '88%',
  },
  slotLabel: {
    fontSize: 8,
    fontWeight: '700',
    textTransform: 'uppercase',
    textAlign: 'center',
    paddingHorizontal: 2,
  },
  slotCount: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotCountText: {
    fontSize: 10,
    fontWeight: '700',
  },
  stageColumn: {
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  stage: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageImage: {
    width: '100%',
    height: '100%',
  },
  stageAvatar: {
    opacity: 0.9,
  },
  stageTryOn: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
  },
  stageTryOnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  noAvatar: {
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 6,
  },
  noAvatarTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 6,
  },
  noAvatarBody: {
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 240,
  },
  noAvatarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  noAvatarBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  overlay: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  overlayText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  note: {
    fontSize: 12,
    lineHeight: 17,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    overflow: 'hidden',
  },
  actions: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 8,
  },
  occasion: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  occasionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  outlineBtn: {
    borderWidth: 1,
  },
  actionText: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  avatarDisabled: {
    paddingVertical: 2,
  },
  avatarDisabledText: {
    fontSize: 11,
    textAlign: 'center',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.4,
  },
});

export default ManualOutfitCreator;
