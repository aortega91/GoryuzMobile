import React, { useRef, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useDispatch } from 'react-redux';

import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import PermissionModal from '@components/PermissionModal';
import Touchable from '@components/Touchable';
import useCameraPermission from '@hooks/useCameraPermission';
import useCircleTheme from '@hooks/useCircleTheme';
import { CameraIcon, CheckIcon, FileSignatureIcon, RotateCcwIcon } from '@assets/icons';
import { AppDispatch } from '@utilities/store';

import { serverMessage, signContract } from '../api/circleApi';
import { loadCircle } from '../circleSlice';
import { AmbassadorContract } from '../types';
import { useCircleFormat } from './CirclePieces';
import SignaturePad, { SignaturePadHandle } from './SignaturePad';

/** zena compresses the selfie at its PREMIUM tier: 1280px. */
const SELFIE_OPTIONS = { cameraType: 'front', maxWidth: 1280, maxHeight: 1280, quality: 0.8 } as const;

interface Props {
  contract: AmbassadorContract;
  defaultName: string;
  onClose: () => void;
}

/**
 * zena `SignContractSheet`: full name, a drawn signature, a selfie taken
 * now (front camera) and the explicit acceptance of this version.
 */
function SignContractSheet({ contract, defaultName, onClose }: Props) {
  const { t } = useCircleFormat();
  const c = useCircleTheme().circle;
  const dispatch = useDispatch<AppDispatch>();
  const sheetRef = useRef<BottomSheetHandle>(null);
  const padRef = useRef<SignaturePadHandle>(null);
  const { openCamera, blockedPermission, handleOpenSettings, dismissPermissionModal } = useCameraPermission();

  const [name, setName] = useState(defaultName);
  const [hasInk, setHasInk] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [selfie, setSelfie] = useState<{ base64: string; mimeType: string } | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = name.trim().length >= 5 && hasInk && !!selfie && accepted;

  const takeSelfie = async () => {
    const res = await openCamera(SELFIE_OPTIONS);
    if (res.status !== 'success') return;
    const asset = res.response.assets?.[0];
    if (!asset?.base64 || !asset.type) return;
    setSelfie({ base64: asset.base64, mimeType: asset.type });
  };

  const submit = async () => {
    if (!ready || saving || !selfie) return;
    setSaving(true);
    setError(null);
    try {
      const signaturePng = await padRef.current?.toPng();
      if (!signaturePng) throw new Error('Empty signature');
      await signContract({ contractId: contract.id, signerName: name.trim(), signaturePng, selfie });
      await dispatch(loadCircle());
      sheetRef.current?.close();
    } catch (err) {
      setError(serverMessage(err) || t('circle.saveError'));
      setSaving(false);
    }
  };

  return (
    <>
      <BottomSheet ref={sheetRef} onClose={onClose} backgroundColor={c.modalBackground} maxHeightRatio={0.92}>
        <View style={styles.content}>
          <View style={styles.titleRow}>
            <View style={[styles.titleIcon, { backgroundColor: c.accentSoftBackground }]}>
              <FileSignatureIcon size={20} color={c.accentSoftText} />
            </View>
            <Text style={[styles.title, { color: c.textPrimary }]}>{t('circle.signTitle')}</Text>
          </View>

          <ScrollView
            style={styles.shrink}
            scrollEnabled={!drawing}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            <View>
              <Text style={[styles.label, { color: c.textPrimary }]}>1. {t('circle.signName')}</Text>
              <TextInput
                testID="sign.name"
                value={name}
                onChangeText={setName}
                editable={!saving}
                autoComplete="name"
                style={[
                  styles.input,
                  { backgroundColor: c.inputBackground, borderColor: c.inputBorder, color: c.inputText },
                  saving && styles.disabled,
                ]}
              />
            </View>

            <View style={saving ? styles.disabled : undefined} pointerEvents={saving ? 'none' : 'auto'}>
              <View style={styles.labelRow}>
                <Text style={[styles.label, styles.labelInline, { color: c.textPrimary }]}>
                  2. {t('circle.signDraw')}
                </Text>
                {hasInk && (
                  <Touchable
                    testID="sign.clear"
                    onPress={() => padRef.current?.clear()}
                    borderRadius={8}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={styles.clearBtn}
                  >
                    <RotateCcwIcon size={12} color={c.textSecondary} />
                    <Text style={[styles.clearText, { color: c.textSecondary }]}>{t('circle.signClear')}</Text>
                  </Touchable>
                )}
              </View>
              <SignaturePad ref={padRef} onChange={setHasInk} onDrawingChange={setDrawing} />
            </View>

            <View>
              <Text style={[styles.label, { color: c.textPrimary }]}>3. {t('circle.signSelfie')}</Text>
              <Text style={[styles.hint, { color: c.textSecondary }]}>{t('circle.signSelfieHint')}</Text>
              <View style={styles.selfieRow}>
                {selfie && (
                  <Image
                    source={{ uri: `data:${selfie.mimeType};base64,${selfie.base64}` }}
                    style={[styles.selfie, { borderColor: c.sectionBackground }]}
                  />
                )}
                <Touchable
                  testID="sign.selfie"
                  onPress={takeSelfie}
                  disabled={saving}
                  borderRadius={12}
                  style={[styles.selfieBtn, { borderColor: c.accentSoftBorder }, saving && styles.disabled]}
                >
                  <CameraIcon size={16} color={c.accentSoftText} />
                  <Text style={[styles.selfieText, { color: c.accentSoftText }]}>
                    {selfie ? t('circle.signRetake') : t('circle.signTakePhoto')}
                  </Text>
                </Touchable>
              </View>
            </View>

            <Touchable
              testID="sign.accept"
              accessibilityState={{ checked: accepted }}
              onPress={() => setAccepted(v => !v)}
              disabled={saving}
              borderRadius={16}
              style={[styles.accept, { backgroundColor: c.tileBackground }, saving && styles.disabled]}
            >
              <View
                style={[
                  styles.checkbox,
                  { borderColor: accepted ? c.buttonPrimary : c.inputBorder },
                  accepted && { backgroundColor: c.buttonPrimary },
                ]}
              >
                {accepted && <CheckIcon size={14} color={c.buttonPrimaryText} />}
              </View>
              <Text style={[styles.acceptText, { color: c.textPrimary }]}>
                {t('circle.signAccept', { version: contract.version })}
              </Text>
            </Touchable>

            {!!error && <Text style={[styles.error, { color: c.danger.text }]}>{error}</Text>}
          </ScrollView>

          <Touchable
            testID="sign.submit"
            onPress={submit}
            disabled={!ready || saving}
            borderRadius={16}
            style={[
              styles.submit,
              { backgroundColor: c.buttonPrimary },
              (!ready || saving) && styles.submitDisabled,
            ]}
          >
            {saving && <ActivityIndicator size="small" color={c.buttonPrimaryText} />}
            <Text style={[styles.submitText, { color: c.buttonPrimaryText }]}>{t('circle.signSubmit')}</Text>
          </Touchable>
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
  content: { paddingHorizontal: 24, paddingBottom: 12, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  titleIcon: { padding: 8, borderRadius: 12 },
  title: { fontSize: 20, fontWeight: '700', flex: 1 },
  body: { gap: 20, paddingBottom: 8 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 4 },
  labelInline: { marginBottom: 0 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  disabled: { opacity: 0.6 },
  clearBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  clearText: { fontSize: 12, fontWeight: '600' },
  hint: { fontSize: 12, lineHeight: 16, marginBottom: 8 },
  selfieRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  selfie: { width: 64, height: 64, borderRadius: 32, borderWidth: 2 },
  selfieBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  selfieText: { fontSize: 14, fontWeight: '700' },
  accept: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: 16, padding: 12 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  acceptText: { fontSize: 14, lineHeight: 19, flex: 1 },
  error: { fontSize: 14 },
  submit: {
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitDisabled: { opacity: 0.5 },
  submitText: { fontSize: 14, fontWeight: '700' },
});

export default SignContractSheet;
