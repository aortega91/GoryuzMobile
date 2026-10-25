import React from 'react';
import {
  ActivityIndicator, StyleSheet, Text, View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';

import Touchable from '@components/Touchable';
import useCollectionTheme from '@hooks/useCollectionTheme';
import { AppDispatch, RootState } from '@utilities/store';
import {
  AlertCircleIcon, ClockIcon, CloseIcon, SparklesIcon,
} from '@assets/icons';
import { IngestJob } from '../api/closetIngestApi';
import { dismissIngestJob } from '../closetIngestSlice';

type Tone = 'ready' | 'neutral' | 'error';

interface BannerProps {
  tone: Tone;
  Icon: React.ComponentType<{ size?: number; color?: string }>;
  text: string;
  action?: { label: string; onPress: () => void; busy?: boolean };
  progress?: { ready: number; total: number };
  onPress?: () => void;
  /** Without this an error banner stayed on screen forever. */
  onDismiss?: () => void;
}

function Banner({
  tone, Icon, text, action, progress, onPress, onDismiss,
}: BannerProps) {
  const { t } = useTranslation();
  const c = useCollectionTheme().collection;
  const colors = {
    ready: { box: c.ingestReadyBackground, border: c.ingestReadyBorder, text: c.ingestReadyText },
    neutral: { box: c.ingestNeutralBackground, border: c.ingestNeutralBorder, text: c.ingestNeutralText },
    error: { box: c.ingestErrorBackground, border: c.ingestErrorBorder, text: c.ingestErrorText },
  }[tone];
  const percent = progress ? Math.round((progress.ready / Math.max(1, progress.total)) * 100) : 0;

  return (
    <Touchable
      onPress={onPress}
      disabled={!onPress}
      borderRadius={16}
      style={[styles.banner, { backgroundColor: colors.box, borderColor: colors.border }]}
    >
      <View style={styles.row}>
        <View style={[styles.iconBox, { backgroundColor: c.ingestIconBox }]}>
          <Icon size={18} color={colors.text} />
        </View>
        <Text style={[styles.text, { color: colors.text }]}>{text}</Text>
        {action && (
          <Touchable
            onPress={action.onPress}
            disabled={action.busy}
            borderRadius={8}
            hitSlop={{
              top: 6, bottom: 6, left: 6, right: 6,
            }}
            style={[styles.action, action.busy && styles.disabled]}
          >
            {action.busy ? (
              <ActivityIndicator size="small" color={colors.text} />
            ) : (
              <Text style={[styles.actionText, { color: colors.text }]}>{action.label}</Text>
            )}
          </Touchable>
        )}
        {onDismiss && (
          <Touchable
            onPress={onDismiss}
            borderRadius={12}
            hitSlop={{
              top: 8, bottom: 8, left: 8, right: 8,
            }}
            accessibilityLabel={t('collection.ingestDismiss')}
            style={styles.dismiss}
          >
            <CloseIcon size={16} color={colors.text} />
          </Touchable>
        )}
      </View>
      {progress && (
        <View style={styles.progressRow}>
          <View style={[styles.progressTrack, { backgroundColor: c.ingestProgressTrack }]}>
            <View
              style={[styles.progressFill, { backgroundColor: c.ingestProgressFill, width: `${percent}%` }]}
            />
          </View>
          <Text style={[styles.progressText, { color: colors.text }]}>
            {progress.ready}/{progress.total}
          </Text>
        </View>
      )}
    </Touchable>
  );
}

interface IngestBannersProps {
  readyJobs: IngestJob[];
  processingJobs: IngestJob[];
  failedJobs: IngestJob[];
  retryingJobId: string | null;
  onReview: (jobId: string) => void;
  onRetry: (jobId: string) => void;
}

/**
 * Bulk-upload banners on the closet — port of zena's `IngestBanner` list in
 * ClosetView. Ready jobs are offered for review, processing ones are
 * announced so the user knows they run on their own, and failed ones can be
 * retried or dismissed (ready and processing cannot: something is still to
 * be done or waited for).
 */
function IngestBanners({
  readyJobs, processingJobs, failedJobs, retryingJobId, onReview, onRetry,
}: IngestBannersProps) {
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const dismissed = useSelector((state: RootState) => state.closetIngest?.dismissedJobIds ?? []);
  const visibleFailed = failedJobs.filter(job => !dismissed.includes(job.id));

  if (readyJobs.length === 0 && processingJobs.length === 0 && visibleFailed.length === 0) {
    return null;
  }

  return (
    <View style={styles.list}>
      {readyJobs.map(job => (
        <Banner
          key={job.id}
          tone="ready"
          Icon={SparklesIcon}
          text={t('collection.ingestReadyBanner', {
            items: t('collection.countItems', { count: job.readyItems }),
          })}
          action={{ label: t('collection.ingestReviewShort'), onPress: () => onReview(job.id) }}
          onPress={() => onReview(job.id)}
        />
      ))}

      {processingJobs.map(job => (
        <Banner
          key={job.id}
          tone="neutral"
          Icon={ClockIcon}
          text={t('collection.ingestProcessingTitle')}
          progress={{ ready: job.readyItems, total: job.totalItems }}
        />
      ))}

      {visibleFailed.map(job => (
        <Banner
          key={job.id}
          tone="error"
          Icon={AlertCircleIcon}
          // Say how many were saved: a bare "could not prepare your pieces"
          // reads as if the whole upload was lost, when usually only a few are.
          text={job.readyItems > 0
            ? t('collection.ingestPartialBanner', { ready: job.readyItems, total: job.totalItems })
            : t('collection.ingestFailedBanner')}
          action={{
            label: t('common.retry'),
            onPress: () => onRetry(job.id),
            busy: retryingJobId === job.id,
          }}
          onPress={() => onReview(job.id)}
          onDismiss={() => dispatch(dismissIngestJob(job.id))}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  banner: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    padding: 8,
    borderRadius: 12,
  },
  text: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 19,
  },
  action: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  dismiss: {
    padding: 2,
  },
  disabled: {
    opacity: 0.6,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '700',
  },
});

export default IngestBanners;
