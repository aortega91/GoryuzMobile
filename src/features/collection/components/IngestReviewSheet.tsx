import React, {
  useCallback, useEffect, useRef, useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import AuthedImage from '@components/AuthedImage';
import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import Touchable from '@components/Touchable';
import useCollectionTheme from '@hooks/useCollectionTheme';
import { logError } from '@utilities/crashlytics';
import toast from '@utilities/toast';
import {
  AlertCircleIcon, CheckIcon, GemIcon, SparklesIcon,
} from '@assets/icons';
import { isHandledByBridge } from '@utilities/outOfGems';
import { usePricing } from '@utilities/pricing';
import {
  approveIngestItems,
  fetchIngestJob,
  IngestJob,
  isJobStalled,
  regenerateIngestItem,
  rejectIngestJob,
  retryIngestJob,
} from '../api/closetIngestApi';


/** Polled while the worker is still cutting out (zena: 5s). */
const POLL_INTERVAL_MS = 5000;

const SHEET_PADDING = 24;
const GRID_GAP = 12;

interface IngestReviewSheetProps {
  jobId: string;
  gemCount: number;
  onClose: () => void;
  /** Garments were added: the closet and the gem balance must reload. */
  onApproved: () => void;
  /** The job changed server-side (rejected, retried): the banners must reload. */
  onJobChanged: () => void;
  onBuyGems: () => void;
}

/**
 * Review of a bulk upload already cut out — port of zena
 * `ClosetIngestReviewModal`. The one place in the flow where gems are
 * charged: approving calls `/closet/ingest/:id/approve`, billed per garment.
 * Rejecting deletes the job and costs nothing.
 */
function IngestReviewSheet({
  jobId, gemCount, onClose, onApproved, onJobChanged, onBuyGems,
}: IngestReviewSheetProps) {
  const sheetRef = useRef<BottomSheetHandle>(null);
  const theme = useCollectionTheme();
  const tokens = theme.collection;
  const { t } = useTranslation();
  // Prices come from the tarifario (/pricing), never from constants.
  const pricing = usePricing();
  const costPerItem = pricing.cost('addItem');
  const { width } = useWindowDimensions();
  const tileSize = (width - SHEET_PADDING * 2 - GRID_GAP) / 2;

  const [job, setJob] = useState<IngestJob | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [isApproving, setIsApproving] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadJob = useCallback(async () => {
    try {
      setJob(await fetchIngestJob(jobId));
    } catch {
      // Logged by the API client. A job opened from an old push may be gone.
      setError(t('collection.ingestApproveError'));
    } finally {
      setIsLoading(false);
    }
  }, [jobId, t]);

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  // It can be opened from the push before the last garment is done.
  const isProcessing = job?.status === 'processing';
  useEffect(() => {
    if (!isProcessing) return undefined;
    const id = setInterval(loadJob, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [isProcessing, loadJob]);

  /**
   * Garments already offered. Only newly ready ones are pre-selected, so
   * garments arriving while the job is still running do not undo what the
   * user already deselected.
   */
  const offeredIds = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!job) return;
    const fresh = job.items.filter(
      item => item.status === 'ready' && !offeredIds.current.has(item.id),
    );
    if (fresh.length === 0) return;
    fresh.forEach(item => offeredIds.current.add(item.id));
    setSelected(prev => {
      const next = new Set(prev);
      fresh.forEach(item => next.add(item.id));
      return next;
    });
  }, [job]);

  const items = job?.items ?? [];
  const hasReadyItems = items.some(item => item.status === 'ready');
  /** Really still processing, not stuck for half an hour. */
  const isWorking = !!job && job.status === 'processing' && !isJobStalled(job);
  const gemCost = selected.size * costPerItem;
  const isBusy = isApproving || isRetrying || regeneratingId !== null;

  const toggleItem = (itemId: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  };

  const handleRegenerate = async (itemId: string) => {
    if (regeneratingId) return;
    setRegeneratingId(itemId);
    setError(null);
    try {
      await regenerateIngestItem(jobId, itemId);
      await loadJob();
      setSelected(prev => new Set(prev).add(itemId));
    } catch (err: unknown) {
      logError(err instanceof Error ? err : new Error(String(err)), 'IngestReviewSheet.regenerate');
      setError(t('collection.regenerateError'));
    } finally {
      setRegeneratingId(null);
    }
  };

  /** Out of gems: say how many are missing, then go to the gem store. */
  const goBuyGems = () => {
    toast.error(t('collection.ingestInsufficient', { count: Math.max(1, gemCost - gemCount) }));
    sheetRef.current?.close(onBuyGems);
  };

  const handleApprove = async () => {
    if (selected.size === 0) return;
    if (gemCost > gemCount) {
      goBuyGems();
      return;
    }
    setError(null);
    setIsApproving(true);
    try {
      await approveIngestItems(jobId, [...selected]);
      sheetRef.current?.close(onApproved);
    } catch (err: unknown) {
      setIsApproving(false);
      // The local balance can be stale; the server has the last word, and its
      // 402 already opened "Te faltan gemas".
      if (isHandledByBridge(err)) return;
      setError(t('collection.ingestApproveError'));
    }
  };

  const handleRetry = async () => {
    setError(null);
    setIsRetrying(true);
    try {
      setJob(await retryIngestJob(jobId));
      onJobChanged();
    } catch {
      setError(t('collection.ingestUnavailable'));
    } finally {
      setIsRetrying(false);
    }
  };

  const handleReject = () => {
    Alert.alert(
      t('collection.ingestRejectConfirmTitle'),
      t('collection.ingestRejectConfirmMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('collection.ingestRejectAction'),
          style: 'destructive',
          onPress: async () => {
            try {
              await rejectIngestJob(jobId);
            } catch {
              // Logged by the API client; the banner list reload shows what is left.
            }
            sheetRef.current?.close(onJobChanged);
          },
        },
      ],
    );
  };

  // ─── Renderers ────────────────────────────────────────────────────────────────

  const renderEmpty = () => (
    <View style={styles.emptyBlock}>
      <View style={[styles.emptyIcon, { backgroundColor: tokens.photoTileBackground }]}>
        {isWorking ? (
          <ActivityIndicator size="small" color={tokens.modalSubtitle} />
        ) : (
          <AlertCircleIcon size={24} color={tokens.modalSubtitle} />
        )}
      </View>
      <Text style={[styles.emptyText, { color: tokens.modalSubtitle }]}>
        {isWorking ? t('collection.ingestNothingReady') : t('collection.ingestFailedBanner')}
      </Text>
      {!isWorking && job && (
        <Touchable
          onPress={handleRetry}
          disabled={isRetrying}
          borderRadius={999}
          style={[
            styles.retryBtn,
            { backgroundColor: tokens.buttonPrimary },
            isRetrying && styles.btnDisabled,
          ]}
        >
          {isRetrying ? (
            <ActivityIndicator size="small" color={tokens.buttonPrimaryText} />
          ) : (
            <SparklesIcon size={14} color={tokens.buttonPrimaryText} />
          )}
          <Text style={[styles.btnText, { color: tokens.buttonPrimaryText }]}>
            {t('common.retry')}
          </Text>
        </Touchable>
      )}
    </View>
  );

  const renderGrid = () => (
    <View style={styles.grid}>
      {items.map(item => {
        const isReady = item.status === 'ready' && !!item.imageData;
        const isSelected = selected.has(item.id);
        const isRegenerating = regeneratingId === item.id;
        return (
          <View key={item.id} style={{ width: tileSize }}>
            <Touchable
              onPress={() => toggleItem(item.id)}
              disabled={!isReady || isApproving}
              borderRadius={16}
              style={[
                styles.tile,
                {
                  height: tileSize,
                  backgroundColor: tokens.photoTileBackground,
                  borderColor: isSelected ? tokens.itemSelectedAccent : tokens.cardBorder,
                },
                !isReady && styles.tileUnavailable,
              ]}
            >
              {isRegenerating || item.status === 'pending' ? (
                <ActivityIndicator
                  size={isRegenerating ? 'large' : 'small'}
                  color={isRegenerating ? tokens.itemSelectedAccent : tokens.modalSubtitle}
                />
              ) : isReady ? (
                <AuthedImage
                  data={item.imageData as string}
                  style={styles.tileImage}
                  resizeMode="contain"
                />
              ) : (
                <View style={styles.tileFailed}>
                  <AlertCircleIcon size={22} color={tokens.modalSubtitle} />
                  <Text style={[styles.tileFailedText, { color: tokens.modalSubtitle }]}>
                    {t('collection.ingestFailedItem')}
                  </Text>
                </View>
              )}

              {isReady && isSelected && (
                <View
                  style={[
                    styles.check,
                    { backgroundColor: tokens.itemSelectedAccent, borderColor: tokens.modalBackground },
                  ]}
                >
                  <CheckIcon size={14} color={tokens.buttonPrimaryText} strokeWidth={3} />
                </View>
              )}

              <View style={[styles.tileNameBar, { backgroundColor: tokens.photoRemoveBackground }]}>
                <Text
                  style={[styles.tileName, { color: tokens.photoRemoveIcon }]}
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
              </View>
            </Touchable>

            <Touchable
              onPress={() => handleRegenerate(item.id)}
              disabled={regeneratingId !== null || item.status === 'pending' || isApproving}
              borderRadius={12}
              style={[
                styles.regenerateBtn,
                { backgroundColor: tokens.ingestReadyBackground },
                (regeneratingId !== null || item.status === 'pending' || isApproving)
                  && styles.btnDisabled,
              ]}
            >
              {isRegenerating ? (
                <ActivityIndicator size="small" color={tokens.cardAiActionIcon} />
              ) : (
                <SparklesIcon size={12} color={tokens.cardAiActionIcon} />
              )}
              <Text style={[styles.regenerateText, { color: tokens.cardAiActionIcon }]}>
                {isRegenerating ? t('collection.regeneratingShort') : t('collection.regenerateAction')}
              </Text>
            </Touchable>
          </View>
        );
      })}
    </View>
  );

  return (
    <BottomSheet
      ref={sheetRef}
      onClose={onClose}
      backgroundColor={tokens.modalBackground}
      maxHeightRatio={0.92}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: tokens.modalTitle }]}>
          {t('collection.ingestReviewTitle')}
        </Text>
        <Text style={[styles.subtitle, { color: tokens.modalSubtitle }]}>
          {t('collection.ingestReviewDescription')}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {error && (
          <View
            style={[
              styles.banner,
              { backgroundColor: tokens.ingestErrorBackground, borderColor: tokens.ingestErrorBorder },
            ]}
          >
            <Text style={[styles.bannerText, { color: tokens.ingestErrorText }]}>{error}</Text>
          </View>
        )}

        {isWorking && job && (
          <View
            style={[
              styles.banner,
              styles.bannerRow,
              { backgroundColor: tokens.noticeBackground, borderColor: tokens.noticeBorder },
            ]}
          >
            <ActivityIndicator size="small" color={tokens.noticeText} />
            <Text style={[styles.bannerText, { color: tokens.noticeText }]}>
              {t('collection.ingestProgressLabel', { ready: job.readyItems, total: job.totalItems })}
            </Text>
          </View>
        )}

        {isLoading ? (
          <View style={styles.emptyBlock}>
            <ActivityIndicator size="large" color={tokens.buttonPrimary} />
          </View>
        ) : hasReadyItems ? renderGrid() : renderEmpty()}
      </ScrollView>

      <View style={styles.footer}>
        <Touchable
          onPress={handleReject}
          disabled={isBusy}
          borderRadius={10}
          style={[
            styles.footerBtn,
            { backgroundColor: tokens.buttonSecondary, borderColor: tokens.ingestErrorBorder },
            isBusy && styles.btnDisabled,
          ]}
        >
          <Text style={[styles.btnText, { color: theme.common.errorRed }]}>
            {t('collection.ingestRejectAction')}
          </Text>
        </Touchable>

        {hasReadyItems && (
          <Touchable
            onPress={handleApprove}
            disabled={selected.size === 0 || isBusy}
            borderRadius={10}
            style={[
              styles.footerBtn,
              styles.footerBtnPrimary,
              { backgroundColor: tokens.buttonPrimary },
              (selected.size === 0 || isBusy) && styles.btnDisabled,
            ]}
          >
            {isApproving ? (
              <ActivityIndicator size="small" color={tokens.buttonPrimaryText} />
            ) : (
              <>
                {selected.size > 0 && (
                  <View style={styles.gemCost}>
                    <GemIcon size={12} color={tokens.buttonPrimaryText} />
                    <Text style={[styles.gemCostText, { color: tokens.buttonPrimaryText }]}>
                      {gemCost === 0 ? t('gems.free') : `-${gemCost}G`}
                    </Text>
                  </View>
                )}
                <Text
                  style={[styles.btnText, { color: tokens.buttonPrimaryText }]}
                  numberOfLines={1}
                >
                  {t('collection.ingestApproveAction', {
                    items: t('collection.countItems', { count: selected.size }),
                  })}
                </Text>
              </>
            )}
          </Touchable>
        )}
      </View>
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
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  subtitle: {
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
  banner: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bannerText: {
    flexShrink: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  emptyBlock: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 16,
  },
  emptyIcon: {
    padding: 12,
    borderRadius: 16,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    maxWidth: 260,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  tile: {
    borderRadius: 16,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileUnavailable: {
    opacity: 0.6,
  },
  tileImage: {
    width: '84%',
    height: '84%',
  },
  tileFailed: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  tileFailedText: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  check: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileNameBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  tileName: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  regenerateBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 12,
  },
  regenerateText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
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
    flexDirection: 'column',
    gap: 2,
    paddingVertical: 8,
  },
  btnDisabled: {
    opacity: 0.4,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  gemCost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  gemCostText: {
    fontSize: 11,
    fontWeight: '700',
  },
});

export default IngestReviewSheet;
