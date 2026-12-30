import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';

import Touchable from '@components/Touchable';
import PermissionModal from '@components/PermissionModal';
import useStylesTheme from '@hooks/useStylesTheme';
import useCameraPermission from '@hooks/useCameraPermission';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CameraIcon,
  CircleCheckIcon,
  CloseIcon,
  GemIcon,
  LightbulbIcon,
  PaletteIcon,
  Share2Icon,
  SparklesIcon,
} from '@assets/icons';
import { loadProfile } from '@features/home/profileSlice';
import { Occasion } from '@features/schedule/types';
import { logError } from '@utilities/crashlytics';
import { AppDispatch } from '@utilities/store';
import { isHandledByBridge } from '@utilities/outOfGems';
import { usePricing } from '@utilities/pricing';
import { Base64Image, asDataUrl, generateOutfitIdeas } from '../api/stylesGenerateApi';
import { capsuleIdeaNames } from '../api/stylesApi';
import { saveIdeasToCapsule } from '../stylesSlice';
import { OCCASIONS, occasionLabelKey } from './outfitCreator/OccasionSheet';
import PhotoSourceSheet, { PhotoSource } from './PhotoSourceSheet';

interface Props {
  onClose: () => void;
  /** Closes the creator and opens Atuendos › Cápsula. */
  onViewCapsule: () => void;
  /** Colour season label from the user's analysis; without it the switch stays off. */
  colorSeason?: string | null;
}

/** Cap agreed with the per-idea charge in zena's middleware. */
const COUNTS = [1, 2, 3, 4] as const;
/** zena compresses the reference to its PREMIUM tier (1280px). */
const REFERENCE_PICK_OPTIONS = { maxWidth: 1280, maxHeight: 1280, quality: 0.8 } as const;

/**
 * "Crear ideas" — outfits invented for an occasion, deliberately not limited
 * to the closet (port of zena OutfitIdeasModal). Every idea is saved on its
 * own into Atuendos › Cápsula, under the chosen category: they're already
 * paid for and used to be lost on close. The colour analysis, when on, makes
 * the server take the colours from the user's palette.
 */
function OutfitIdeasCreator({ onClose, onViewCapsule, colorSeason }: Props) {
  const { t } = useTranslation();
  // Prices come from the tarifario (/pricing), never from constants.
  const pricing = usePricing();
  const ideaCost = pricing.cost('outfitIdea');
  const { styles: s } = useStylesTheme();
  const dispatch = useDispatch<AppDispatch>();
  const { openCamera, openGallery, blockedPermission, handleOpenSettings, dismissPermissionModal } =
    useCameraPermission();

  const hasColorAnalysis = !!colorSeason;
  const [occasion, setOccasion] = useState('');
  const [capsuleCategory, setCapsuleCategory] = useState<Occasion>('casual');
  const [useColorAnalysis, setUseColorAnalysis] = useState(hasColorAnalysis);
  const [count, setCount] = useState<number>(2);
  const [reference, setReference] = useState<Base64Image | null>(null);
  const [pickingPhoto, setPickingPhoto] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedCount, setSavedCount] = useState<number | null>(null);
  /** Category the shown results were saved under (the pill may change after). */
  const [savedCategory, setSavedCategory] = useState<Occasion>('casual');

  const busy = isGenerating || isSaving;
  const totalCost = ideaCost * count;
  const canGenerate = occasion.trim().length > 0 && !busy;

  const handlePickReference = async (source: PhotoSource) => {
    const res =
      source === 'camera' ? await openCamera(REFERENCE_PICK_OPTIONS) : await openGallery(REFERENCE_PICK_OPTIONS);
    if (res.status !== 'success') return;
    const asset = res.response.assets?.[0];
    if (asset?.base64 && asset.type) setReference({ base64: asset.base64, mimeType: asset.type });
  };

  const saveIdeas = async (generated: string[], prompt: string, category: Occasion) => {
    setIsSaving(true);
    setSavedCategory(category);
    try {
      const names = capsuleIdeaNames(prompt, generated.length);
      const result = await dispatch(
        saveIdeasToCapsule({
          ideas: generated.map((imageData, i) => ({ imageData, name: names[i] })),
          prompt,
          category,
        }),
      ).unwrap();
      setSavedCount(result.saved);
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)), 'OutfitIdeasCreator.save');
      setSavedCount(0);
    } finally {
      setIsSaving(false);
    }
  };

  const handleGenerate = async () => {
    if (!canGenerate) return;
    const prompt = occasion.trim();
    setIsGenerating(true);
    setError(null);
    setSavedCount(null);
    let generated: string[] = [];
    try {
      const result = await generateOutfitIdeas({
        occasion: prompt,
        count,
        reference,
        useColorAnalysis: hasColorAnalysis && useColorAnalysis,
      });
      generated = result.images.map(b => asDataUrl(b));
      setImages(generated);
      dispatch(loadProfile());
      // Fewer ideas than requested means some failed — say so.
      if (result.images.length < result.requested) {
        setError(t('styles.ideasPartial', { got: result.images.length, requested: result.requested }));
      }
    } catch (err) {
      // Out of gems: the "Te faltan gemas" modal already opened.
      if (!isHandledByBridge(err)) {
        logError(err instanceof Error ? err : new Error(String(err)), 'OutfitIdeasCreator.generate');
        setError(t('styles.ideasError'));
      }
    } finally {
      setIsGenerating(false);
    }
    if (generated.length > 0) await saveIdeas(generated, prompt, capsuleCategory);
  };

  const handleShare = async (src: string) => {
    try {
      // iOS shares the image itself from a data URL; Android's Share API only
      // carries text, so there the idea can't leave the app yet.
      await Share.share(Platform.OS === 'ios' ? { url: src } : { message: t('styles.ideasShareMessage') });
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)), 'OutfitIdeasCreator.share');
    }
  };

  const disabledStyle = busy && styles.disabled;
  const colorOn = hasColorAnalysis && useColorAnalysis;

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={busy ? undefined : onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: s.background }]} edges={['top', 'bottom']}>
        <View style={[styles.header, { borderBottomColor: s.modalBorder }]}>
          <Touchable
            testID="ideas.back"
            onPress={onClose}
            disabled={busy}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            borderRadius={20}
          >
            <ArrowLeftIcon size={22} color={s.headerTitle} />
          </Touchable>
          <LightbulbIcon size={20} color={s.toneIdeas} />
          <Text style={[styles.headerTitle, { color: s.headerTitle }]}>{t('styles.createIdeas')}</Text>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.block}>
            <Text style={[styles.label, { color: s.modalTitle }]}>{t('styles.ideasOccasionLabel')}</Text>
            <TextInput
              testID="ideas.occasion"
              value={occasion}
              onChangeText={setOccasion}
              multiline
              maxLength={500}
              editable={!busy}
              textAlignVertical="top"
              placeholder={t('styles.ideasOccasionPlaceholder')}
              placeholderTextColor={s.creatorInputPlaceholder}
              style={[
                styles.textarea,
                { backgroundColor: s.creatorInputBackground, borderColor: s.creatorInputBorder, color: s.creatorInputText },
                disabledStyle,
              ]}
            />
          </View>

          <View style={styles.block}>
            <Text style={[styles.label, { color: s.modalTitle }]}>{t('styles.ideasCapsuleLabel')}</Text>
            <Text style={[styles.hint, { color: s.modalSubtitle }]}>{t('styles.ideasCapsuleHint')}</Text>
            <View style={styles.pillRow}>
              {OCCASIONS.map(option => {
                const isOn = capsuleCategory === option;
                return (
                  <Touchable
                    key={option}
                    testID={`ideas.category.${option}`}
                    accessibilityState={{ selected: isOn }}
                    onPress={() => setCapsuleCategory(option)}
                    disabled={busy}
                    borderRadius={16}
                    style={[
                      styles.pill,
                      isOn
                        ? { backgroundColor: s.toneIdeas, borderColor: s.toneIdeas }
                        : { backgroundColor: s.choiceBackground, borderColor: s.choiceBorder },
                      disabledStyle,
                    ]}
                  >
                    <Text style={[styles.pillText, { color: isOn ? s.toneOnColor : s.choiceText }]}>
                      {t(occasionLabelKey(option))}
                    </Text>
                  </Touchable>
                );
              })}
            </View>
          </View>

          <View style={[styles.colorRow, { borderColor: s.choiceBorder }, disabledStyle]}>
            <PaletteIcon size={18} color={s.toneIdeas} />
            <View style={styles.colorText}>
              <Text style={[styles.colorTitle, { color: s.modalTitle }]}>{t('styles.ideasUseColorAnalysis')}</Text>
              <Text style={[styles.hint, { color: s.modalSubtitle }]}>
                {hasColorAnalysis
                  ? t('styles.ideasColorAnalysisSeason', { season: colorSeason })
                  : t('styles.ideasColorAnalysisMissing')}
              </Text>
            </View>
            <Switch
              testID="ideas.colorSwitch"
              value={colorOn}
              disabled={!hasColorAnalysis || busy}
              onValueChange={setUseColorAnalysis}
              trackColor={{ false: s.ideasSwitchOff, true: s.toneIdeas }}
              thumbColor={s.toneOnColor}
              ios_backgroundColor={s.ideasSwitchOff}
              accessibilityLabel={t('styles.ideasUseColorAnalysis')}
              style={!hasColorAnalysis && styles.switchUnavailable}
            />
          </View>

          <View style={styles.block}>
            <Text style={[styles.label, { color: s.modalTitle }]}>{t('styles.ideasCountLabel')}</Text>
            <View style={styles.countRow}>
              {COUNTS.map(n => {
                const active = count === n;
                return (
                  <Touchable
                    key={n}
                    testID={`ideas.count.${n}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => setCount(n)}
                    disabled={busy}
                    borderRadius={12}
                    style={[
                      styles.countBtn,
                      active
                        ? { backgroundColor: s.toneIdeas, borderColor: s.toneIdeas }
                        : { backgroundColor: s.choiceBackground, borderColor: s.choiceBorder },
                      disabledStyle,
                    ]}
                  >
                    <Text style={[styles.countText, { color: active ? s.toneOnColor : s.choiceText }]}>{n}</Text>
                  </Touchable>
                );
              })}
            </View>
          </View>

          <View style={styles.block}>
            <Text style={[styles.label, { color: s.modalTitle }]}>{t('styles.ideasReferenceLabel')}</Text>
            {reference ? (
              <View style={[styles.refReady, { backgroundColor: s.createIdeasBackground, borderColor: s.createIdeasBorder }]}>
                <Image source={{ uri: `data:${reference.mimeType};base64,${reference.base64}` }} style={styles.refThumb} />
                <Text style={[styles.refReadyText, { color: s.createIdeasTitle }]}>{t('styles.ideasReferenceReady')}</Text>
                <Touchable
                  onPress={() => setReference(null)}
                  disabled={busy}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  borderRadius={12}
                  accessibilityLabel={t('styles.essenceRemoveImage')}
                >
                  <CloseIcon size={16} color={s.createIdeasDesc} />
                </Touchable>
              </View>
            ) : (
              <Touchable
                testID="ideas.reference"
                onPress={() => setPickingPhoto(true)}
                disabled={busy}
                borderRadius={12}
                style={[styles.refAdd, { borderColor: s.modalBorder }, disabledStyle]}
              >
                <CameraIcon size={16} color={s.modalSubtitle} />
                <Text style={[styles.refAddText, { color: s.modalSubtitle }]}>{t('styles.ideasReferenceAdd')}</Text>
              </Touchable>
            )}
            <Text style={[styles.hint, { color: s.modalSubtitle }]}>{t('styles.ideasReferenceHint')}</Text>
          </View>

          {error && (
            <Text testID="ideas.error" style={[styles.error, { color: s.actionDangerText, backgroundColor: s.buttonDanger }]}>{error}</Text>
          )}

          {images.length > 0 && (
            <View style={styles.block}>
              {isSaving ? (
                <View style={[styles.status, { backgroundColor: s.ideasSavingBackground }]}>
                  <ActivityIndicator size="small" color={s.modalSubtitle} />
                  <Text style={[styles.statusText, { color: s.modalSubtitle }]}>{t('styles.ideasSaving')}</Text>
                </View>
              ) : savedCount !== null && savedCount > 0 ? (
                <View
                  testID="ideas.status.saved"
                  style={[styles.status, styles.statusBordered, { backgroundColor: s.ideasSavedBackground, borderColor: s.ideasSavedBorder }]}
                >
                  <CircleCheckIcon size={14} color={s.ideasSavedText} />
                  <Text style={[styles.statusText, { color: s.ideasSavedText }]}>
                    {t('styles.ideasSavedInCapsule', {
                      count: savedCount,
                      category: t(occasionLabelKey(savedCategory)),
                    })}
                  </Text>
                  <Touchable
                    testID="ideas.viewCapsule"
                    onPress={onViewCapsule}
                    borderRadius={8}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={styles.viewCapsule}
                  >
                    <Text style={[styles.viewCapsuleText, { color: s.ideasSavedText }]}>{t('styles.ideasViewCapsule')}</Text>
                    <ArrowRightIcon size={12} color={s.ideasSavedText} />
                  </Touchable>
                </View>
              ) : savedCount === 0 ? (
                <Text style={[styles.error, { color: s.actionDangerText, backgroundColor: s.buttonDanger }]}>
                  {t('styles.ideasSaveFailed')}
                </Text>
              ) : null}
              <View style={styles.grid}>
                {images.map((src, i) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <View key={i} style={styles.gridCell}>
                    <Image source={{ uri: src }} style={[styles.ideaImage, { borderColor: s.modalBorder }]} resizeMode="cover" />
                    <Touchable
                      onPress={() => handleShare(src)}
                      borderRadius={10}
                      style={[styles.shareBtn, { borderColor: s.modalBorder }]}
                    >
                      <Share2Icon size={13} color={s.modalSubtitle} />
                      <Text style={[styles.shareText, { color: s.modalSubtitle }]}>{t('styles.actionShare')}</Text>
                    </Touchable>
                  </View>
                ))}
              </View>
            </View>
          )}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: s.modalBorder }]}>
          <Touchable
            testID="ideas.generate"
            onPress={handleGenerate}
            disabled={!canGenerate}
            borderRadius={16}
            style={[styles.generateBtn, { backgroundColor: s.toneIdeas }, !canGenerate && styles.disabled]}
          >
            {busy ? (
              <>
                <ActivityIndicator color={s.toneOnColor} size="small" />
                <Text style={[styles.generateText, { color: s.toneOnColor }]}>
                  {isGenerating ? t('styles.ideasGenerating') : t('styles.ideasSaving')}
                </Text>
              </>
            ) : (
              <>
                <SparklesIcon size={18} color={s.toneOnColor} />
                <Text style={[styles.generateText, { color: s.toneOnColor }]}>
                  {images.length > 0 ? t('styles.ideasRegenerate') : t('styles.ideasGenerate')}
                </Text>
                <GemIcon size={13} color={s.toneOnColor} />
                <Text style={[styles.generateText, { color: s.toneOnColor }]}>{totalCost}</Text>
              </>
            )}
          </Touchable>
        </View>
      </SafeAreaView>

      {pickingPhoto && (
        <PhotoSourceSheet
          title={t('styles.ideasReferenceLabel')}
          hint={t('styles.ideasReferenceHint')}
          onSelect={handlePickReference}
          onClose={() => setPickingPhoto(false)}
        />
      )}
      {blockedPermission && (
        <PermissionModal
          type={blockedPermission}
          onOpenSettings={handleOpenSettings}
          onDismiss={dismissPermissionModal}
        />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, gap: 20, paddingBottom: 32 },
  block: { gap: 8 },
  label: { fontSize: 14, fontWeight: '700' },
  hint: { fontSize: 12, lineHeight: 16 },
  textarea: { height: 96, borderRadius: 14, borderWidth: 1, padding: 12, fontSize: 14, lineHeight: 20 },
  countRow: { flexDirection: 'row', gap: 8 },
  countBtn: { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 12, borderWidth: 1 },
  countText: { fontSize: 14, fontWeight: '700' },
  refReady: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 12, borderWidth: 1 },
  refThumb: { width: 44, height: 44, borderRadius: 8 },
  refReadyText: { flex: 1, fontSize: 14, fontWeight: '600' },
  refAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  refAddText: { fontSize: 14, fontWeight: '600' },
  error: { fontSize: 13, padding: 12, borderRadius: 12, overflow: 'hidden' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1 },
  pillText: { fontSize: 12, fontWeight: '700' },
  colorRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, borderWidth: 1 },
  colorText: { flex: 1, gap: 2 },
  colorTitle: { fontSize: 14, fontWeight: '700' },
  switchUnavailable: { opacity: 0.4 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12 },
  statusBordered: { borderWidth: 1 },
  statusText: { flex: 1, fontSize: 12, lineHeight: 16 },
  viewCapsule: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewCapsuleText: { fontSize: 12, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gridCell: { width: '47%', gap: 6 },
  ideaImage: { width: '100%', aspectRatio: 9 / 16, borderRadius: 12, borderWidth: 1 },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  shareText: { fontSize: 12, fontWeight: '700' },
  footer: { padding: 16, borderTopWidth: StyleSheet.hairlineWidth },
  generateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
  },
  generateText: { fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.6 },
});

export default OutfitIdeasCreator;
