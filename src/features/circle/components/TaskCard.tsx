import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useDispatch } from 'react-redux';

import AuthedImage from '@components/AuthedImage';
import PermissionModal from '@components/PermissionModal';
import Touchable from '@components/Touchable';
import useCameraPermission from '@hooks/useCameraPermission';
import useCircleTheme from '@hooks/useCircleTheme';
import { CheckIcon, CloseIcon, ImagePlusIcon } from '@assets/icons';
import PhotoSourceSheet, { PhotoSource } from '@features/styles/components/PhotoSourceSheet';
import { AppDispatch } from '@utilities/store';
import { logError } from '@utilities/crashlytics';

import { deleteEvidence, serverMessage, uploadEvidence } from '../api/circleApi';
import { loadCircle } from '../circleSlice';
import { AmbassadorEvidence, EvidenceStatus, MonthTask } from '../types';
import { ToneColors } from '../theme';
import { useCircleFormat } from './CirclePieces';
import ImagePreview from './ImagePreview';

/** zena compresses evidences at its PREMIUM tier: 1280px. */
const EVIDENCE_PICK_OPTIONS = { maxWidth: 1280, maxHeight: 1280, quality: 0.8 } as const;

const STATUS_KEYS: Record<EvidenceStatus, string> = {
  pending: 'circle.evidencePending',
  approved: 'circle.evidenceApproved',
  rejected: 'circle.evidenceRejected',
};

interface Props {
  task: MonthTask;
  /** This task's evidences for the month shown */
  evidences: AmbassadorEvidence[];
  /** Only the current month takes evidences */
  canUpload: boolean;
}

/**
 * zena `TaskCard`: a month's task as N numbered slots, one per time it asks
 * for: each slot is a screenshot (with its review state) or a gap to upload
 * one. Rejected ones free their slot and are listed apart with the reason.
 */
function TaskCard({ task, evidences, canUpload }: Props) {
  const { t, date } = useCircleFormat();
  const c = useCircleTheme().circle;
  const dispatch = useDispatch<AppDispatch>();
  const { openCamera, openGallery, blockedPermission, handleOpenSettings, dismissPermissionModal } =
    useCameraPermission();

  const [picking, setPicking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const statusTone: Record<EvidenceStatus, ToneColors> = {
    pending: c.warning,
    approved: c.success,
    rejected: c.danger,
  };

  const complete = task.done >= task.target;
  const filled = evidences
    .filter(evidence => evidence.status !== 'rejected')
    .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));
  const rejected = evidences.filter(evidence => evidence.status === 'rejected');
  const slots = Array.from({ length: task.target }, (_, i) => filled[i] ?? null);
  const firstEmpty = slots.findIndex(slot => slot === null);

  const upload = async (image: { base64: string; mimeType: string }) => {
    setUploading(true);
    setError(null);
    try {
      await uploadEvidence(task.id, image);
      await dispatch(loadCircle());
    } catch (err) {
      setError(serverMessage(err) || t('circle.evidenceError'));
    } finally {
      setUploading(false);
    }
  };

  /** Resolves once the picker returns so the source sheet can close; the upload carries on. */
  const handlePick = async (source: PhotoSource) => {
    const res =
      source === 'camera'
        ? await openCamera(EVIDENCE_PICK_OPTIONS)
        : await openGallery(EVIDENCE_PICK_OPTIONS);
    if (res.status !== 'success') return;
    const asset = res.response.assets?.[0];
    if (!asset?.base64 || !asset.type) return;
    upload({ base64: asset.base64, mimeType: asset.type });
  };

  const remove = async (id: string) => {
    setRemovingId(id);
    setError(null);
    try {
      await deleteEvidence(id);
      await dispatch(loadCircle());
    } catch (err) {
      logError(err, 'Circle.removeEvidence');
      setError(serverMessage(err) || t('circle.evidenceError'));
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <View testID={`task.${task.id}`} style={[styles.card, { borderColor: c.sectionBorder }]}>
      <View style={styles.head}>
        <View
          style={[
            styles.check,
            { backgroundColor: complete ? c.success.text : c.buttonMuted },
          ]}
        >
          <CheckIcon size={16} color={complete ? c.sectionBackground : c.textMuted} />
        </View>
        <View style={styles.headTexts}>
          <Text style={[styles.label, { color: c.textPrimary }]}>{task.label}</Text>
          <Text style={styles.progress}>
            <Text style={[styles.progressStrong, { color: complete ? c.success.text : c.textPrimary }]}>
              {t('circle.taskApproved', { done: task.done, target: task.target })}
            </Text>
            {task.pending > 0 && (
              <Text style={{ color: c.warning.text }}>
                {' · '}
                {t('circle.taskInReview', { count: task.pending })}
              </Text>
            )}
          </Text>
        </View>
      </View>

      <View style={[styles.slots, { borderTopColor: c.divider }]}>
        {slots.map((evidence, index) => (
          <View
            key={evidence?.id ?? `slot-${index}`}
            style={[
              styles.slot,
              index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.divider },
            ]}
          >
            <Text style={[styles.slotNumber, { color: c.textMuted }]}>{index + 1}</Text>
            {evidence ? (
              <>
                <Touchable
                  onPress={() => evidence.evidenceUrl && setPreview(evidence.evidenceUrl)}
                  borderRadius={8}
                >
                  <AuthedImage
                    data={evidence.evidenceUrl}
                    style={[styles.thumb, { backgroundColor: c.imagePlaceholder }]}
                    resizeMode="cover"
                    loaderColor={c.loader}
                    placeholderColor={c.imagePlaceholder}
                  />
                </Touchable>
                <View style={styles.slotTexts}>
                  <View
                    style={[styles.chip, { backgroundColor: statusTone[evidence.status].background }]}
                  >
                    <Text style={[styles.chipText, { color: statusTone[evidence.status].text }]}>
                      {t(STATUS_KEYS[evidence.status])}
                    </Text>
                  </View>
                  <Text style={[styles.slotDate, { color: c.textMuted }]}>{date(evidence.createdAt)}</Text>
                </View>
                {evidence.status === 'pending' && canUpload && (
                  removingId === evidence.id ? (
                    <ActivityIndicator size="small" color={c.loader} style={styles.removeBtn} />
                  ) : (
                    <Touchable
                      testID="task.remove"
                      onPress={() => remove(evidence.id)}
                      disabled={removingId !== null}
                      borderRadius={16}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      accessibilityLabel={t('circle.evidenceRemove')}
                      style={styles.removeBtn}
                    >
                      <CloseIcon size={16} color={c.textMuted} />
                    </Touchable>
                  )
                )}
              </>
            ) : canUpload && index === firstEmpty ? (
              <Touchable
                testID={`task.upload.${task.id}`}
                onPress={() => setPicking(true)}
                disabled={uploading}
                borderRadius={12}
                style={[
                  styles.uploadBtn,
                  { borderColor: c.accentSoftBorder },
                  uploading && styles.disabled,
                ]}
              >
                {uploading ? (
                  <ActivityIndicator size="small" color={c.accentSoftText} />
                ) : (
                  <ImagePlusIcon size={16} color={c.accentSoftText} />
                )}
                <Text style={[styles.uploadText, { color: c.accentSoftText }]}>
                  {uploading ? t('circle.evidenceUploading') : t('circle.evidenceUpload')}
                </Text>
              </Touchable>
            ) : (
              <Text style={[styles.emptySlot, { color: c.textMuted }]}>{t('circle.evidenceEmpty')}</Text>
            )}
          </View>
        ))}
      </View>

      {rejected.length > 0 && (
        <View style={[styles.rejected, { borderTopColor: c.divider, backgroundColor: c.danger.background }]}>
          {rejected.map(evidence => (
            <View key={evidence.id} style={styles.rejectedRow}>
              <Touchable
                onPress={() => evidence.evidenceUrl && setPreview(evidence.evidenceUrl)}
                borderRadius={6}
              >
                <AuthedImage
                  data={evidence.evidenceUrl}
                  style={styles.rejectedThumb}
                  resizeMode="cover"
                  placeholderColor={c.imagePlaceholder}
                />
              </Touchable>
              <Text style={[styles.rejectedText, { color: c.danger.text }]}>
                {t('circle.evidenceRejectedNote', {
                  note: evidence.reviewNote || t('circle.evidenceNoReason'),
                })}
              </Text>
            </View>
          ))}
        </View>
      )}

      {!!error && <Text testID="task.error" style={[styles.error, { color: c.danger.text }]}>{error}</Text>}

      {picking && (
        <PhotoSourceSheet
          title={t('circle.evidenceUpload')}
          hint={t('circle.evidenceHint')}
          onSelect={handlePick}
          onClose={() => setPicking(false)}
        />
      )}
      {blockedPermission && (
        <PermissionModal
          type={blockedPermission}
          onOpenSettings={handleOpenSettings}
          onDismiss={dismissPermissionModal}
        />
      )}
      {preview && <ImagePreview image={preview} onClose={() => setPreview(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16 },
  check: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  headTexts: { flex: 1, minWidth: 0 },
  label: { fontSize: 14, lineHeight: 19 },
  progress: { fontSize: 12, marginTop: 4 },
  progressStrong: { fontWeight: '700' },
  slots: { borderTopWidth: StyleSheet.hairlineWidth },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  slotNumber: { width: 20, fontSize: 12, fontWeight: '700' },
  thumb: { width: 40, height: 40, borderRadius: 8 },
  slotTexts: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  chip: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  chipText: { fontSize: 11, fontWeight: '700' },
  slotDate: { fontSize: 11, marginTop: 2 },
  removeBtn: { padding: 8 },
  uploadBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  uploadText: { fontSize: 14, fontWeight: '700' },
  disabled: { opacity: 0.6 },
  emptySlot: { fontSize: 14 },
  rejected: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, paddingVertical: 10, gap: 6 },
  rejectedRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rejectedThumb: { width: 28, height: 28, borderRadius: 6, opacity: 0.7 },
  rejectedText: { fontSize: 12, flexShrink: 1 },
  error: { fontSize: 12, paddingHorizontal: 16, paddingBottom: 12 },
});

export default TaskCard;
