import React, { useState, useCallback, useRef } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Asset } from 'react-native-image-picker';

import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import PermissionModal from '@components/PermissionModal';
import Touchable from '@components/Touchable';
import useCollectionTheme from '@hooks/useCollectionTheme';
import useCameraPermission from '@hooks/useCameraPermission';
import { logError } from '@utilities/crashlytics';
import { purchasesEnabled } from '@utilities/purchases';
import {
  CameraIcon, ClockIcon, CloseIcon, GemIcon, ImageIcon, PlusIcon, SparklesIcon,
} from '@assets/icons';
import { isHandledByBridge } from '@utilities/outOfGems';
import { gemLabel, usePricing } from '@utilities/pricing';
import { identifyItems } from '../api/aiApi';
import {
  createIngestJob,
  ingestErrorOf,
  IngestJob,
  IngestPhotoInput,
  MAX_INGEST_PHOTOS,
  uploadIngestPhoto,
} from '../api/closetIngestApi';


/**
 * Photos are downscaled at pick time, like zena's `compressImageFile` default
 * tier: ten full-size photos as base64 would be heavy to hold and to upload.
 */
const PICK_OPTIONS = { maxWidth: 800, maxHeight: 800 } as const;

const SHEET_PADDING = 24;
const GRID_COLUMNS = 3;
const GRID_GAP = 8;

type Stage = 'upload' | 'analyzing' | 'confirm' | 'starting' | 'queued';

interface SelectedPhoto {
  id: string;
  uri: string;
  base64: string;
  mimeType: string;
}

/** A photo already scanned, ready to become part of the job. */
interface AnalyzedPhoto {
  base64: string;
  mimeType: string;
  items: { name: string; category: string }[];
}

interface AddItemSheetProps {
  gemCount: number;
  /** Open bulk-upload jobs — the one this sheet created shows its progress. */
  jobs: IngestJob[];
  onClose: () => void;
  /** A job was created: the closet refreshes its banners. */
  onQueued: () => void;
  onReviewJob: (jobId: string) => void;
  onBuyGems: () => void;
}

let photoSeq = 0;
const toSelectedPhoto = (asset: Asset): SelectedPhoto | null => {
  if (!asset.base64 || !asset.uri) return null;
  photoSeq += 1;
  return {
    id: `${Date.now()}-${photoSeq}`,
    uri: asset.uri,
    base64: asset.base64,
    mimeType: asset.type ?? 'image/jpeg',
  };
};

/**
 * Add garments — port of zena `AddItemModal`. The user picks up to 10 photos,
 * the garments are identified (free) and the total cost is confirmed BEFORE
 * anything starts.
 *
 * The slow part — cutting out each garment — runs in zena's worker, so this
 * only creates the job: the user can close the sheet, even the app, and comes
 * back through the notification. Gems are charged on approval, in
 * `IngestReviewSheet`.
 */
function AddItemSheet({
  gemCount, jobs, onClose, onQueued, onReviewJob, onBuyGems,
}: AddItemSheetProps) {
  const sheetRef = useRef<BottomSheetHandle>(null);
  const theme = useCollectionTheme();
  const tokens = theme.collection;
  const { t } = useTranslation();
  // Prices come from the tarifario (/pricing), never from constants.
  const pricing = usePricing();
  const costPerItem = pricing.cost('addItem');
  const { width } = useWindowDimensions();
  const tileSize = (width - SHEET_PADDING * 2 - GRID_GAP * (GRID_COLUMNS - 1)) / GRID_COLUMNS;

  const {
    openCamera,
    openGallery,
    blockedPermission,
    dismissPermissionModal,
    handleOpenSettings,
  } = useCameraPermission();

  const [stage, setStage] = useState<Stage>('upload');
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [analyzed, setAnalyzed] = useState<AnalyzedPhoto[]>([]);
  const [analyzeProgress, setAnalyzeProgress] = useState({ current: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);

  const isBusy = stage === 'analyzing' || stage === 'starting';
  const room = MAX_INGEST_PHOTOS - photos.length;

  const totalItems = analyzed.reduce((sum, photo) => sum + photo.items.length, 0);
  const gemCost = totalItems * costPerItem;
  const missingGems = Math.max(0, gemCost - gemCount);

  /** The job just created, to show its progress without leaving the sheet. */
  const currentJob = jobs.find(job => job.id === jobId);

  const addAssets = useCallback((assets: Asset[] | undefined) => {
    const picked = (assets ?? [])
      .map(toSelectedPhoto)
      .filter((photo): photo is SelectedPhoto => photo !== null);
    if (picked.length === 0) return;

    // The picker is already capped at `room`; the camera adds one at a time.
    setError(picked.length > room
      ? t('collection.maxPhotosReached', { max: MAX_INGEST_PHOTOS })
      : null);
    setPhotos(prev => [...prev, ...picked].slice(0, MAX_INGEST_PHOTOS));
  }, [room, t]);

  const handlePickCamera = useCallback(async () => {
    if (room <= 0) {
      setError(t('collection.maxPhotosReached', { max: MAX_INGEST_PHOTOS }));
      return;
    }
    const result = await openCamera(PICK_OPTIONS);
    if (result.status !== 'success') return;
    addAssets(result.response.assets);
  }, [room, openCamera, addAssets, t]);

  // The gallery is the natural way to load several at once.
  const handlePickGallery = useCallback(async () => {
    if (room <= 0) {
      setError(t('collection.maxPhotosReached', { max: MAX_INGEST_PHOTOS }));
      return;
    }
    const result = await openGallery({ ...PICK_OPTIONS, selectionLimit: room });
    if (result.status !== 'success') return;
    addAssets(result.response.assets);
  }, [room, openGallery, addAssets, t]);

  const handleRemovePhoto = (id: string) => {
    setError(null);
    setPhotos(prev => prev.filter(photo => photo.id !== id));
  };

  /**
   * Step 1: identify. It is free, and it is what lets the user see the exact
   * cost before committing to anything.
   */
  const handleAnalyze = useCallback(async () => {
    if (photos.length === 0) return;
    setStage('analyzing');
    setError(null);

    const results: AnalyzedPhoto[] = [];
    try {
      // One photo at a time, like zena: it drives the progress label and keeps
      // ten parallel Gemini calls from hitting the quota.
      await photos.reduce(async (previous, photo, index) => {
        await previous;
        setAnalyzeProgress({ current: index + 1, total: photos.length });
        const items = await identifyItems(photo.base64, photo.mimeType);
        if (items.length > 0) {
          results.push({ base64: photo.base64, mimeType: photo.mimeType, items });
        }
      }, Promise.resolve());
    } catch (err: unknown) {
      logError(err instanceof Error ? err : new Error(String(err)), 'AddItemSheet.analyze');
      setError(t('collection.processingError'));
      setStage('upload');
      return;
    }

    if (results.length === 0) {
      setError(t('collection.noItemsIdentifiedMulti'));
      setStage('upload');
      return;
    }

    setAnalyzed(results);
    setStage('confirm');
  }, [photos, t]);

  /** Step 2: upload the photos and create the job. From here on the app is not needed. */
  const handleConfirm = useCallback(async () => {
    setStage('starting');
    setError(null);
    try {
      const uploaded: IngestPhotoInput[] = await Promise.all(
        analyzed.map(async photo => ({
          imageUrl: await uploadIngestPhoto(photo.base64, photo.mimeType),
          mimeType: photo.mimeType,
          items: photo.items,
        })),
      );
      const job = await createIngestJob(uploaded);
      setJobId(job.id);
      setStage('queued');
      onQueued();
    } catch (err: unknown) {
      const code = ingestErrorOf(err);
      if (isHandledByBridge(err)) {
        // The "Te faltan gemas" modal already opened, with cost and balance.
      } else if (code === 'Ingest in progress') {
        setError(t('collection.ingestAlreadyRunning'));
      } else if (code === 'Ingest unavailable') {
        setError(t('collection.ingestUnavailable'));
      } else {
        setError(t('collection.processingError'));
      }
      setStage('confirm');
    }
  }, [analyzed, onQueued, t]);

  const handleReview = () => {
    if (!jobId) return;
    const id = jobId;
    sheetRef.current?.close(() => onReviewJob(id));
  };

  // ─── Renderers ────────────────────────────────────────────────────────────────

  const tileStyle = { width: tileSize, height: tileSize };

  const renderUpload = () => (
    <>
      <Text style={[styles.title, { color: tokens.modalTitle }]}>
        {t('collection.scanningTitle')}
      </Text>
      <Text style={[styles.subtitle, { color: tokens.modalSubtitle }]}>
        {t('collection.scanningSubtitle', { max: MAX_INGEST_PHOTOS })}
      </Text>

      <View style={styles.pickOptions}>
        <Touchable
          onPress={handlePickCamera}
          borderRadius={14}
          style={[
            styles.pickOption,
            {
              backgroundColor: tokens.secondLifeOptionBackground,
              borderColor: tokens.secondLifeOptionBorder,
            },
          ]}
        >
          <CameraIcon size={36} color={tokens.cameraPickIcon} />
          <Text style={[styles.pickLabel, { color: tokens.modalTitle }]}>
            {t('collection.addFromCamera')}
          </Text>
          <Text style={[styles.pickDesc, { color: tokens.modalSubtitle }]}>
            {t('collection.addFromCameraDesc')}
          </Text>
        </Touchable>

        <Touchable
          onPress={handlePickGallery}
          borderRadius={14}
          style={[
            styles.pickOption,
            {
              backgroundColor: tokens.secondLifeOptionBackground,
              borderColor: tokens.secondLifeOptionBorder,
            },
          ]}
        >
          <ImageIcon size={36} color="#7C3AED" />
          <Text style={[styles.pickLabel, { color: tokens.modalTitle }]}>
            {t('collection.addFromGallery')}
          </Text>
          <Text style={[styles.pickDesc, { color: tokens.modalSubtitle }]}>
            {t('collection.addFromGalleryDesc')}
          </Text>
        </Touchable>
      </View>

      {photos.length > 0 && (
        <View style={styles.photosBlock}>
          <Text style={[styles.photosCount, { color: tokens.modalSubtitle }]}>
            {t('collection.selectedPhotosCount', { count: photos.length, max: MAX_INGEST_PHOTOS })}
          </Text>
          <View style={styles.photoGrid}>
            {photos.map(photo => (
              <View
                key={photo.id}
                style={[
                  styles.photoTile,
                  tileStyle,
                  { backgroundColor: tokens.photoTileBackground, borderColor: tokens.cardBorder },
                ]}
              >
                <Image source={{ uri: photo.uri }} style={styles.photoImage} resizeMode="cover" />
                <Touchable
                  onPress={() => handleRemovePhoto(photo.id)}
                  borderRadius={12}
                  hitSlop={{
                    top: 8, bottom: 8, left: 8, right: 8,
                  }}
                  accessibilityLabel={t('collection.removePhoto')}
                  style={[styles.photoRemove, { backgroundColor: tokens.photoRemoveBackground }]}
                >
                  <CloseIcon size={12} color={tokens.photoRemoveIcon} strokeWidth={2.5} />
                </Touchable>
              </View>
            ))}
            {room > 0 && (
              <Touchable
                onPress={handlePickGallery}
                borderRadius={12}
                style={[styles.photoAdd, tileStyle, { borderColor: tokens.photoAddBorder }]}
              >
                <PlusIcon size={20} color={tokens.photoAddText} />
                <Text style={[styles.photoAddText, { color: tokens.photoAddText }]}>
                  {t('collection.addMorePhotos')}
                </Text>
              </Touchable>
            )}
          </View>
        </View>
      )}

      <View
        style={[
          styles.notice,
          { backgroundColor: tokens.noticeBackground, borderColor: tokens.noticeBorder },
        ]}
      >
        <GemIcon size={14} color={tokens.noticeText} />
        <Text style={[styles.noticeText, { color: tokens.noticeText }]}>
          {costPerItem === 0 ? t('collection.gemCostNoticeFree') : t('collection.gemCostNotice', { cost: costPerItem })}
        </Text>
      </View>
    </>
  );

  const renderWorking = () => (
    <View style={styles.centerBlock}>
      <ActivityIndicator size="large" color={tokens.buttonPrimary} />
      <Text style={[styles.workingLabel, { color: tokens.modalTitle }]}>
        {stage === 'analyzing'
          ? t('collection.analyzingPhotos', analyzeProgress)
          : t('collection.ingestStarting')}
      </Text>
      <Text style={[styles.workingHint, { color: tokens.modalSubtitle }]}>
        {stage === 'analyzing'
          ? t('collection.analyzingPhotosDescription')
          : t('collection.ingestStartingDescription')}
      </Text>
    </View>
  );

  const renderConfirm = () => (
    <>
      <Text style={[styles.title, { color: tokens.modalTitle }]}>
        {t('collection.ingestConfirmTitle')}
      </Text>
      <View style={styles.summaryRow}>
        <View style={[styles.summaryIcon, { backgroundColor: tokens.ingestReadyBackground }]}>
          <SparklesIcon size={22} color={tokens.itemSelectedAccent} />
        </View>
        <Text style={[styles.summaryText, { color: tokens.modalTitle }]}>
          {t('collection.ingestFoundSummary', {
            items: t('collection.countItems', { count: totalItems }),
            photos: t('collection.countPhotos', { count: analyzed.length }),
          })}
        </Text>
      </View>

      <View style={[styles.costRow, { borderColor: tokens.modalBorder }]}>
        <Text style={[styles.costLabel, { color: tokens.modalSubtitle }]}>
          {t('collection.totalCost')}
        </Text>
        <View style={[styles.costBadge, { backgroundColor: tokens.gemBadgeBackground, borderColor: tokens.gemBadgeBorder }]}>
          <GemIcon size={14} color={tokens.gemBadgeText} />
          <Text style={[styles.costValue, { color: tokens.gemBadgeText }]}>{gemLabel(gemCost, t)}</Text>
        </View>
      </View>

      {/* The balance only shows when it is a problem. */}
      {missingGems > 0 && (
        <Text style={[styles.insufficient, { color: theme.common.errorRed }]}>
          {t('collection.ingestInsufficient', { count: missingGems })}
        </Text>
      )}
    </>
  );

  const renderQueued = () => (
    <View style={styles.centerBlock}>
      <View style={[styles.queuedIcon, { backgroundColor: tokens.ingestReadyBackground }]}>
        <ClockIcon size={36} color={tokens.itemSelectedAccent} />
      </View>
      <Text style={[styles.workingLabel, { color: tokens.modalTitle }]}>
        {t('collection.ingestQueuedTitle')}
      </Text>
      <Text style={[styles.workingHint, { color: tokens.modalSubtitle }]}>
        {t('collection.ingestQueuedDescription')}
      </Text>
      {currentJob && (
        <View style={styles.queuedProgress}>
          <View style={[styles.progressTrack, { backgroundColor: tokens.ingestProgressTrack }]}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: tokens.ingestProgressFill,
                  width: `${Math.round((currentJob.readyItems / Math.max(1, currentJob.totalItems)) * 100)}%`,
                },
              ]}
            />
          </View>
          <Text style={[styles.progressLabel, { color: tokens.modalSubtitle }]}>
            {t('collection.ingestProgressLabel', {
              ready: currentJob.readyItems,
              total: currentJob.totalItems,
            })}
          </Text>
        </View>
      )}
    </View>
  );

  const primaryAction = (() => {
    if (stage === 'upload') {
      return {
        label: t('collection.analyzePhotosAction'),
        Icon: SparklesIcon,
        onPress: handleAnalyze,
        disabled: photos.length === 0,
      };
    }
    if (stage === 'confirm') {
      if (missingGems > 0 && !purchasesEnabled) {
        // No way to buy gems here (Android, see purchases.ts): say why it can't continue.
        return {
          label: t('collection.notEnoughGemsAction'), Icon: GemIcon, onPress: () => {}, disabled: true,
        };
      }
      return missingGems > 0
        ? {
          label: t('collection.buyGemsAction'),
          Icon: GemIcon,
          onPress: () => sheetRef.current?.close(onBuyGems),
          disabled: false,
        }
        : {
          label: t('collection.continueAction'), Icon: null, onPress: handleConfirm, disabled: false,
        };
    }
    if (stage === 'queued' && currentJob?.status === 'ready') {
      return {
        label: t('collection.ingestReviewAction'), Icon: null, onPress: handleReview, disabled: false,
      };
    }
    return null;
  })();

  return (
    <>
      <BottomSheet
        ref={sheetRef}
        onClose={onClose}
        backgroundColor={tokens.modalBackground}
        draggable={!isBusy}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {error && (
            <View
              style={[
                styles.errorBox,
                { backgroundColor: tokens.ingestErrorBackground, borderColor: tokens.ingestErrorBorder },
              ]}
            >
              <Text style={[styles.errorText, { color: tokens.ingestErrorText }]}>{error}</Text>
            </View>
          )}
          {stage === 'upload' && renderUpload()}
          {isBusy && renderWorking()}
          {stage === 'confirm' && renderConfirm()}
          {stage === 'queued' && renderQueued()}
        </ScrollView>

        <View style={styles.footer}>
          <Touchable
            onPress={() => sheetRef.current?.close()}
            disabled={isBusy}
            borderRadius={10}
            style={[
              styles.footerBtn,
              { backgroundColor: tokens.buttonSecondary, borderColor: tokens.buttonSecondaryBorder },
              isBusy && styles.btnDisabled,
            ]}
          >
            <Text style={[styles.btnText, { color: tokens.buttonSecondaryText }]}>
              {stage === 'queued' ? t('collection.closeAction') : t('common.cancel')}
            </Text>
          </Touchable>

          {primaryAction && (
            <Touchable
              onPress={primaryAction.onPress}
              disabled={primaryAction.disabled}
              borderRadius={10}
              style={[
                styles.footerBtn,
                styles.footerBtnPrimary,
                { backgroundColor: tokens.buttonPrimary },
                primaryAction.disabled && styles.btnDisabled,
              ]}
            >
              {primaryAction.Icon && (
                <primaryAction.Icon size={16} color={tokens.buttonPrimaryText} />
              )}
              <Text
                style={[styles.btnText, { color: tokens.buttonPrimaryText }]}
                numberOfLines={1}
              >
                {primaryAction.label}
              </Text>
            </Touchable>
          )}
        </View>
      </BottomSheet>

      {blockedPermission && (
        <PermissionModal
          type={blockedPermission}
          onOpenSettings={handleOpenSettings}
          onDismiss={dismissPermissionModal}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  content: {
    padding: SHEET_PADDING,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    marginTop: -8,
  },
  pickOptions: {
    flexDirection: 'row',
    gap: 12,
  },
  pickOption: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    borderRadius: 14,
    borderWidth: 1.5,
    gap: 8,
  },
  pickLabel: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  pickDesc: {
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
  },
  photosBlock: {
    gap: 10,
  },
  photosCount: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  photoTile: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoRemove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoAdd: {
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  photoAddText: {
    fontSize: 11,
    fontWeight: '500',
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  centerBlock: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    gap: 14,
  },
  workingLabel: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  workingHint: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 300,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  summaryIcon: {
    padding: 10,
    borderRadius: 16,
  },
  summaryText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
  },
  costRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  costLabel: {
    fontSize: 14,
  },
  costBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  costValue: {
    fontSize: 14,
    fontWeight: '700',
  },
  insufficient: {
    fontSize: 14,
    fontWeight: '600',
  },
  queuedIcon: {
    padding: 20,
    borderRadius: 999,
  },
  queuedProgress: {
    width: '100%',
    maxWidth: 280,
    alignItems: 'center',
    gap: 8,
  },
  progressTrack: {
    width: '100%',
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  errorBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: SHEET_PADDING,
    paddingTop: 8,
  },
  footerBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  footerBtnPrimary: {
    borderWidth: 0,
  },
  btnDisabled: {
    opacity: 0.4,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '600',
  },
});

export default AddItemSheet;
