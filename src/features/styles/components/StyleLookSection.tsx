import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';

import Touchable from '@components/Touchable';
import AuthedImage from '@components/AuthedImage';
import PermissionModal from '@components/PermissionModal';
import useStylesTheme from '@hooks/useStylesTheme';
import useCameraPermission from '@hooks/useCameraPermission';
import { CameraIcon } from '@assets/icons';
import { updateProfile } from '@features/profile/api/profileUpdateApi';
import { updateProfileLocally } from '@features/home/profileSlice';
import { logError } from '@utilities/crashlytics';
import { AppDispatch } from '@utilities/store';
import PhotoSourceSheet, { PhotoSource } from './PhotoSourceSheet';

interface Props {
  /** Stored look: an `/api/images/...` path once uploaded, or null/'' when none. */
  image: string | null | undefined;
}

/**
 * zena compresses this look to its lightest (FREE) tier: the server attaches
 * it to every stylist-chat message, so each extra pixel is input tokens on
 * every message. Palette and silhouette read fine at 800px.
 */
const LOOK_PICK_OPTIONS = { maxWidth: 800, maxHeight: 800, quality: 0.7 } as const;

/**
 * "Adjunta un look" under "Cómo me visto" (zena StylistView). A photo of a look
 * that represents the user; it's saved on the profile and the server sends it
 * with every stylist-chat message as a visual reference. Attaching is free.
 */
function StyleLookSection({ image }: Props) {
  const { t } = useTranslation();
  const { styles: s } = useStylesTheme();
  const dispatch = useDispatch<AppDispatch>();
  const { openCamera, openGallery, blockedPermission, handleOpenSettings, dismissPermissionModal } =
    useCameraPermission();
  const [picking, setPicking] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (stylePromptImage: string) => {
    setIsSaving(true);
    setError(null);
    try {
      const updated = await updateProfile({ stylePromptImage });
      dispatch(updateProfileLocally(updated));
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)), 'StyleLookSection.save');
      setError(t('styles.styleLookError'));
    } finally {
      setIsSaving(false);
    }
  };

  /** Resolves once the picker returns so the source sheet can close; the upload carries on. */
  const handlePick = async (source: PhotoSource) => {
    const res = source === 'camera' ? await openCamera(LOOK_PICK_OPTIONS) : await openGallery(LOOK_PICK_OPTIONS);
    if (res.status !== 'success') return;
    const asset = res.response.assets?.[0];
    if (!asset?.base64 || !asset.type) return;
    save(`data:${asset.type};base64,${asset.base64}`);
  };

  return (
    <View style={styles.wrap}>
      <Text style={[styles.title, { color: s.modalTitle }]}>{t('styles.styleLookTitle')}</Text>
      <Text style={[styles.hint, { color: s.modalSubtitle }]}>{t('styles.styleLookHint')}</Text>

      {image ? (
        <View testID="styleLook.card" style={[styles.card, { backgroundColor: s.styleLookBackground, borderColor: s.styleLookBorder }]}>
          <AuthedImage data={image} style={styles.thumb} resizeMode="cover" />
          <Text style={[styles.ready, { color: s.styleLookText }]}>{t('styles.styleLookReady')}</Text>
          <View style={styles.actions}>
            {isSaving ? (
              <ActivityIndicator size="small" color={s.styleLookReplaceText} />
            ) : (
              <>
                <Touchable
                  testID="styleLook.replace"
                  onPress={() => setPicking(true)}
                  borderRadius={8}
                  style={[
                    styles.actionBtn,
                    { backgroundColor: s.styleLookButtonBackground, borderColor: s.styleLookReplaceBorder },
                  ]}
                >
                  <Text style={[styles.actionText, { color: s.styleLookReplaceText }]}>
                    {t('styles.styleLookReplace')}
                  </Text>
                </Touchable>
                <Touchable
                  testID="styleLook.remove"
                  onPress={() => save('')}
                  borderRadius={8}
                  style={[
                    styles.actionBtn,
                    { backgroundColor: s.styleLookButtonBackground, borderColor: s.styleLookRemoveBorder },
                  ]}
                >
                  <Text style={[styles.actionText, { color: s.actionDangerText }]}>{t('styles.styleLookRemove')}</Text>
                </Touchable>
              </>
            )}
          </View>
        </View>
      ) : (
        <Touchable
          testID="styleLook.add"
          onPress={() => setPicking(true)}
          disabled={isSaving}
          borderRadius={12}
          style={[styles.add, { borderColor: s.modalBorder }, isSaving && styles.disabled]}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color={s.modalSubtitle} />
          ) : (
            <CameraIcon size={16} color={s.modalSubtitle} />
          )}
          <Text style={[styles.addText, { color: s.modalSubtitle }]}>{t('styles.styleLookAdd')}</Text>
        </Touchable>
      )}

      {error && <Text testID="styleLook.error" style={[styles.error, { color: s.actionDangerText }]}>{error}</Text>}

      {picking && (
        <PhotoSourceSheet
          title={t('styles.styleLookTitle')}
          hint={t('styles.styleLookHint')}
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
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  title: { fontSize: 14, fontWeight: '700' },
  hint: { fontSize: 12, lineHeight: 16, marginBottom: 6 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 12, borderWidth: 1 },
  thumb: { width: 64, height: 80, borderRadius: 8 },
  ready: { flex: 1, fontSize: 14, fontWeight: '600' },
  actions: { gap: 6, alignItems: 'stretch', minWidth: 72 },
  actionBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, alignItems: 'center' },
  actionText: { fontSize: 12, fontWeight: '700' },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  addText: { fontSize: 14, fontWeight: '600' },
  error: { fontSize: 12, marginTop: 4 },
  disabled: { opacity: 0.6 },
});

export default StyleLookSection;
