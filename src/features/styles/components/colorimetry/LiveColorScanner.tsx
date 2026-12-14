import React, {
  useCallback, useEffect, useMemo, useRef, useState,
} from 'react';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import Svg, {
  Defs, LinearGradient, Rect, Stop,
} from 'react-native-svg';
import {
  Camera,
  CommonResolutions,
  useCameraDevice,
  useCameraPermission as useVisionCameraPermission,
  usePhotoOutput,
  type CameraRef,
} from 'react-native-vision-camera';

import Touchable from '@components/Touchable';
import { requiredPlanFromError, RequiredPlan } from '@components/UpgradeModal';
import useStylesTheme from '@hooks/useStylesTheme';
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckIcon,
  CloseIcon,
  PlusIcon,
  SparklesIcon,
} from '@assets/icons';
import { UserProfile } from '@features/home/api/profileApi';
import { loadProfile } from '@features/home/profileSlice';
import { logError } from '@utilities/crashlytics';
import { AppDispatch } from '@utilities/store';
import { isHandledByBridge } from '@utilities/outOfGems';
import { toBase64Image } from '../../api/stylesGenerateApi';
import {
  analyzeColorDrape,
  analyzeGarmentCompatibility,
  SavedDrapeColor,
  suggestDrapeColors,
} from '../../api/colorimetryApi';
import { bytesToBase64, fitScale } from '../../colorimetry/camera';
import {
  DrapeColor, describeColor, hexToRgb, presetDrapes, toOverlay, toSolid,
} from '../../colorimetry/drapeColors';
import CustomColorSheet from './CustomColorSheet';

export type ScanMode = 'drape' | 'garment';

interface Props {
  mode: ScanMode;
  profile: UserProfile | null;
  onClose: () => void;
  onSaveDrape: (color: SavedDrapeColor) => void;
  /** The endpoint refused for the plan: the caller shows the upgrade sheet. */
  onUpgrade: (plan: RequiredPlan) => void;
}

/** zena scans the garment again every 8 s while live is on. */
const GARMENT_INTERVAL_MS = 8000;
/** The model only needs to recognise a face or a garment. */
const MAX_SIDE = 512;
const JPEG_QUALITY = 0.8;
/** zena keeps the custom colour plus the five presets. */
const MAX_DRAPES = 6;
const SAVED_FEEDBACK_MS = 3000;
/**
 * Frame source. Android: a silent preview snapshot. iOS has no preview
 * snapshot in VisionCamera, so it captures a photo (same split as the
 * colorimetry light meter).
 */
const USE_SNAPSHOT = Platform.OS === 'android';

const toError = (err: unknown) => (err instanceof Error ? err : new Error(String(err)));

/**
 * Live colour tests — port of zena's ARScannerModal in its `drape` and
 * `garment` modes.
 *
 * Drapes: a colour is laid under the face as a gradient and, while live is on,
 * every colour picked is judged on the user's avatar (or the camera frame when
 * there is none). Garment: while live is on, the frame is judged every 8 s
 * against the user's avatar. Each analysis costs gems, charged server-side.
 */
function LiveColorScanner({
  mode, profile, onClose, onSaveDrape, onUpgrade,
}: Props) {
  const { t } = useTranslation();
  const { styles: s } = useStylesTheme();
  const dispatch = useDispatch<AppDispatch>();

  const permission = useVisionCameraPermission();
  // A garment is pointed at, a drape is looked at on oneself.
  const device = useCameraDevice(mode === 'drape' ? 'front' : 'back');
  const photoOutput = usePhotoOutput({
    targetResolution: CommonResolutions.HD_4_3,
    containerFormat: 'jpeg',
    quality: JPEG_QUALITY,
    qualityPrioritization: 'speed',
  });
  const constraints = useMemo(() => [{ resolutionBias: photoOutput }], [photoOutput]);
  const cameraRef = useRef<CameraRef>(null);

  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [previewReady, setPreviewReady] = useState(false);
  const [drapes, setDrapes] = useState<DrapeColor[]>(() => presetDrapes(t));
  const [selected, setSelected] = useState<DrapeColor | null>(null);
  const [isLive, setIsLive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState('');
  const [suggested, setSuggested] = useState<DrapeColor[] | null>(null);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showCustom, setShowCustom] = useState(false);

  const processingRef = useRef(false);
  /** The avatar is fetched once, not on every 8-second scan. */
  const userImageRef = useRef<{ base64: string; mimeType: string } | null | undefined>(undefined);

  const cameraActive = appActive && permission.hasPermission;
  const permissionDenied = permission.status === 'denied' || permission.status === 'restricted';

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => setAppActive(state === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (permission.canRequestPermission) permission.requestPermission();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permission.canRequestPermission]);

  const grabFrame = useCallback(async (): Promise<string | null> => {
    try {
      const full = USE_SNAPSHOT
        ? await cameraRef.current?.takeSnapshot()
        : await (await photoOutput.capturePhoto({ flashMode: 'off' }, {})).toImageAsync();
      if (!full) return null;
      const scale = fitScale(full.width, full.height, MAX_SIDE);
      const small = await full.resizeAsync(
        Math.max(1, Math.round(full.width * scale)),
        Math.max(1, Math.round(full.height * scale)),
      );
      const encoded = await small.toEncodedImageDataAsync('jpg', JPEG_QUALITY);
      return bytesToBase64(new Uint8Array(encoded.buffer));
    } catch (err) {
      logError(toError(err), `liveScanner.${mode}.frame`);
      return null;
    }
  }, [mode, photoOutput]);

  /** Without an avatar the camera frame stands in: the face is right there. */
  const getUserImage = useCallback(async () => {
    if (userImageRef.current === undefined) {
      const src = profile?.avatarImage || profile?.bodyImage;
      userImageRef.current = src ? await toBase64Image(src) : null;
    }
    return userImageRef.current;
  }, [profile?.avatarImage, profile?.bodyImage]);

  /** Shared failure path: plan → upgrade sheet; anything else stops live. */
  const handleFailure = useCallback((err: unknown) => {
    const plan = requiredPlanFromError(err);
    if (plan) {
      onClose();
      onUpgrade(plan);
      return;
    }
    logError(toError(err), `liveScanner.${mode}`);
    setIsLive(false);
    // Out of gems: the modal already said it, no result text under it.
    setResult(isHandledByBridge(err) ? '' : t('styles.drape.error'));
  }, [mode, onClose, onUpgrade, t]);

  const analyze = useCallback(async (colorName?: string) => {
    if (processingRef.current) return;
    processingRef.current = true;
    setIsProcessing(true);
    try {
      const frame = await grabFrame();
      if (!frame) throw new Error('No camera frame');
      const user = await getUserImage();
      if (mode === 'drape') {
        const feedback = await analyzeColorDrape({
          imageBase64: user?.base64 || frame,
          mimeType: user?.mimeType || 'image/jpeg',
          colorName: colorName || t('styles.drape.detectedColor'),
          colorSeason: profile?.colorSeason || undefined,
        });
        setResult(`${t('styles.drape.recommendation', { percentage: feedback.percentage })}\n\n${feedback.feedback}`);
      } else {
        const match = await analyzeGarmentCompatibility({
          userImageBase64: user?.base64 || frame,
          userMime: user?.mimeType || 'image/jpeg',
          clothImageBase64: frame,
          clothMime: 'image/jpeg',
          // Without a test say so, rather than guessing a season: a wrong one
          // is worse advice than none (zena).
          colorSeason: profile?.colorSeason || t('styles.drape.seasonUnknown'),
        });
        setResult(t('styles.drape.garmentResult', { percentage: match.percentage, reason: match.reason }));
      }
      dispatch(loadProfile());
    } catch (err) {
      handleFailure(err);
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
    }
  }, [dispatch, getUserImage, grabFrame, handleFailure, mode, profile?.colorSeason, t]);

  /**
   * Latest `analyze`, so the garment loop below doesn't restart when it is
   * recreated. It is recreated after every scan (the gem refresh re-renders
   * the parent), and restarting the loop then fired the next paid scan at
   * once — the spinner never went away.
   */
  const analyzeRef = useRef(analyze);
  analyzeRef.current = analyze;

  // Garment: while live is on, scan, then wait 8 s after each result before
  // the next — zena restarts its 8 s timer once a scan finishes, too.
  useEffect(() => {
    if (mode !== 'garment' || !isLive || !previewReady) return undefined;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const loop = async () => {
      await analyzeRef.current();
      if (!cancelled) timer = setTimeout(loop, GARMENT_INTERVAL_MS);
    };
    loop();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [isLive, mode, previewReady]);

  const selectDrape = (color: DrapeColor) => {
    setSelected(color);
    setResult('');
    setSaved(false);
    if (isLive) analyze(color.name);
  };

  const toggleLive = () => {
    const next = !isLive;
    setIsLive(next);
    // Turning it on with a colour already laid judges that colour right away.
    if (next && mode === 'drape' && selected) analyze(selected.name);
  };

  const addCustom = (hex: string) => {
    const rgb = hexToRgb(hex);
    if (!rgb) return;
    const color = { hex: toOverlay(rgb.r, rgb.g, rgb.b), name: describeColor(t, rgb.r, rgb.g, rgb.b) };
    setDrapes(prev => [color, ...prev.filter(c => c.hex !== color.hex)].slice(0, MAX_DRAPES));
    selectDrape(color);
  };

  const handleSuggest = async () => {
    setIsSuggesting(true);
    try {
      const frame = await grabFrame();
      if (!frame) throw new Error('No camera frame');
      const colors = await suggestDrapeColors({ imageBase64: frame, mimeType: 'image/jpeg' });
      dispatch(loadProfile());
      setSuggested(colors.flatMap(c => {
        const rgb = hexToRgb(c.hex);
        return rgb ? [{ hex: toOverlay(rgb.r, rgb.g, rgb.b), name: c.name }] : [];
      }));
    } catch (err) {
      handleFailure(err);
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleSave = () => {
    if (!selected || !result) return;
    onSaveDrape({
      id: Date.now().toString(), hex: selected.hex, name: selected.name, result,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), SAVED_FEEDBACK_MS);
  };

  const title = mode === 'drape' ? t('styles.drape.scannerTitle') : t('styles.drape.garmentScannerTitle');
  const description = mode === 'drape' ? t('styles.drape.scannerHint') : t('styles.drape.garmentScannerHint');

  const renderCamera = () => {
    if (permissionDenied || (permission.hasPermission && !device)) {
      return (
        <View style={styles.center}>
          <AlertTriangleIcon size={40} color={s.scannerStop} />
          <Text style={[styles.errorText, { color: s.scannerText }]}>{t('styles.colorimetry.cameraError')}</Text>
          {permissionDenied && (
            <Touchable
              onPress={() => Linking.openSettings()}
              borderRadius={12}
              style={[styles.settingsBtn, { backgroundColor: s.scannerStart }]}
            >
              <Text style={[styles.settingsText, { color: s.scannerText }]}>{t('permissions.openSettings')}</Text>
            </Touchable>
          )}
        </View>
      );
    }
    return (
      <>
        {device && (
          <Camera
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            device={device}
            outputs={[photoOutput]}
            constraints={constraints}
            isActive={cameraActive}
            mirrorMode="auto"
            resizeMode="cover"
            onPreviewStarted={() => setPreviewReady(true)}
            onPreviewStopped={() => setPreviewReady(false)}
            onError={err => logError(toError(err), `liveScanner.${mode}.camera`)}
          />
        )}

        {mode === 'drape' && selected && (
          <Svg style={styles.drapeOverlay} pointerEvents="none">
            <Defs>
              <LinearGradient id="drape" x1="0" y1="1" x2="0" y2="0">
                <Stop offset="0" stopColor={toSolid(selected.hex)} stopOpacity={0.4} />
                <Stop offset="1" stopColor={toSolid(selected.hex)} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#drape)" />
          </Svg>
        )}

        {isLive && <View pointerEvents="none" style={[styles.liveBorder, { borderColor: s.scannerLiveBorder }]} />}

        {!previewReady && (
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <ActivityIndicator color={s.scannerText} />
          </View>
        )}

        {isProcessing && (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
            <View style={[styles.pill, { backgroundColor: s.scannerScrim }]}>
              <ActivityIndicator size="small" color={s.scannerText} />
              <Text style={[styles.pillText, { color: s.scannerText }]}>{t('styles.drape.analyzing')}</Text>
            </View>
          </View>
        )}

        {!!result && (
          <View style={[styles.result, { backgroundColor: s.scannerResultBackground }]}>
            <View style={styles.resultRow}>
              <Text style={[styles.resultText, { color: s.scannerResultText }]}>{result}</Text>
              <Touchable
                onPress={() => setResult('')}
                borderRadius={12}
                hitSlop={{
                  top: 8, bottom: 8, left: 8, right: 8,
                }}
                accessibilityLabel={t('styles.drape.hideResult')}
              >
                <CloseIcon size={16} color={s.scannerResultMuted} />
              </Touchable>
            </View>
            {mode === 'drape' && selected && (
              <Touchable
                onPress={handleSave}
                disabled={saved}
                borderRadius={10}
                style={[styles.saveBtn, { backgroundColor: saved ? s.scannerSaved : s.scannerSwatchRing }]}
              >
                {saved && <CheckIcon size={16} color={s.scannerText} />}
                <Text style={[styles.saveText, { color: s.scannerText }]}>
                  {saved ? t('styles.drape.saved') : t('styles.drape.save')}
                </Text>
              </Touchable>
            )}
          </View>
        )}
      </>
    );
  };

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={[styles.root, { backgroundColor: s.scannerBackground }]}>
        <View style={styles.stage}>
          {renderCamera()}

          <SafeAreaView edges={['top']} style={[styles.header, { backgroundColor: s.scannerScrim }]}>
            <View style={styles.headerRow}>
              <Touchable
                onPress={onClose}
                borderRadius={20}
                hitSlop={{
                  top: 8, bottom: 8, left: 8, right: 8,
                }}
                accessibilityLabel={t('styles.colorimetry.goBack')}
                style={styles.headerBtn}
              >
                <ArrowLeftIcon size={22} color={s.scannerText} />
              </Touchable>
              <View style={styles.headerText}>
                <Text style={[styles.title, { color: s.scannerText }]}>{title}</Text>
                <Text style={[styles.description, { color: s.scannerSubtext }]}>{description}</Text>
              </View>
              {mode === 'drape' ? (
                <Touchable
                  onPress={handleSuggest}
                  disabled={isSuggesting || !previewReady}
                  borderRadius={12}
                  style={[
                    styles.suggestBtn,
                    { backgroundColor: s.scannerSuggest },
                    (isSuggesting || !previewReady) && styles.disabled,
                  ]}
                >
                  {isSuggesting ? (
                    <ActivityIndicator size="small" color={s.scannerText} />
                  ) : (
                    <SparklesIcon size={12} color={s.scannerText} />
                  )}
                  <Text style={[styles.suggestText, { color: s.scannerText }]}>{t('styles.drape.suggest')}</Text>
                </Touchable>
              ) : (
                <View style={styles.headerBtn} />
              )}
            </View>

            {suggested && suggested.length > 0 && (
              <View style={[styles.suggested, { backgroundColor: s.scannerScrim }]}>
                <Text style={[styles.suggestedLabel, { color: s.scannerText }]}>{t('styles.drape.suggested')}</Text>
                <View style={styles.suggestedRow}>
                  {suggested.map(color => (
                    <Touchable
                      key={color.hex}
                      onPress={() => selectDrape(color)}
                      borderRadius={16}
                      accessibilityLabel={color.name}
                      style={[
                        styles.suggestedSwatch,
                        {
                          backgroundColor: toSolid(color.hex),
                          borderColor: selected?.hex === color.hex ? s.scannerText : s.scannerScrim,
                        },
                      ]}
                    >
                      {selected?.hex === color.hex && <CheckIcon size={14} color={s.scannerText} />}
                    </Touchable>
                  ))}
                </View>
              </View>
            )}
          </SafeAreaView>
        </View>

        <SafeAreaView edges={['bottom']} style={[styles.panel, { backgroundColor: s.scannerPanelBackground, borderTopColor: s.scannerPanelBorder }]}>
          {mode === 'drape' && (
            <>
              <Text style={[styles.panelLabel, { color: s.scannerPanelLabel }]}>{t('styles.drape.drapesLabel')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.swatchRow}>
                <Touchable
                  onPress={() => setShowCustom(true)}
                  borderRadius={24}
                  accessibilityLabel={t('styles.drape.pickColor')}
                  style={[styles.addSwatch, { borderColor: s.scannerAddBorder, backgroundColor: s.scannerAddBackground }]}
                >
                  <PlusIcon size={20} color={s.scannerAddIcon} />
                </Touchable>
                <View style={[styles.divider, { backgroundColor: s.scannerPanelBorder }]} />
                {drapes.map(color => {
                  const isOn = selected?.hex === color.hex;
                  return (
                    <Touchable key={color.hex} onPress={() => selectDrape(color)} borderRadius={12} style={styles.swatchItem}>
                      <View
                        style={[
                          styles.swatch,
                          { backgroundColor: toSolid(color.hex), borderColor: isOn ? s.scannerSwatchRing : s.scannerPanelBackground },
                        ]}
                      >
                        {isOn && <CheckIcon size={18} color={s.scannerText} />}
                      </View>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.swatchName,
                          { color: isOn ? s.scannerSwatchRing : s.scannerPanelText },
                          isOn && styles.swatchNameOn,
                        ]}
                      >
                        {color.name}
                      </Text>
                    </Touchable>
                  );
                })}
              </ScrollView>
            </>
          )}

          <Touchable
            onPress={toggleLive}
            disabled={!previewReady}
            borderRadius={16}
            style={[
              styles.liveBtn,
              { backgroundColor: isLive ? s.scannerStop : s.scannerStart },
              !previewReady && styles.disabled,
            ]}
          >
            <Text style={[styles.liveText, { color: s.scannerText }]}>
              {isLive
                ? t('styles.drape.stop')
                : mode === 'drape' ? t('styles.drape.start') : t('styles.drape.garmentStart')}
            </Text>
          </Touchable>
        </SafeAreaView>
      </View>

      {showCustom && (
        <CustomColorSheet onPick={addCustom} onClose={() => setShowCustom(false)} />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  stage: { flex: 1, overflow: 'hidden' },
  center: {
    flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24,
  },
  errorText: { fontSize: 14, textAlign: 'center' },
  settingsBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
  settingsText: { fontSize: 14, fontWeight: '700' },
  drapeOverlay: {
    position: 'absolute', left: 0, right: 0, bottom: 0, height: '66%',
  },
  liveBorder: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 6,
    borderRadius: 12,
  },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
  },
  pillText: { fontSize: 12, fontWeight: '700' },
  result: {
    position: 'absolute', left: 16, right: 16, bottom: 16, borderRadius: 14, padding: 14, gap: 10,
  },
  resultRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  resultText: {
    flex: 1, fontSize: 14, fontWeight: '700', lineHeight: 19,
  },
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10, borderRadius: 10,
  },
  saveText: { fontSize: 14, fontWeight: '700' },
  header: {
    position: 'absolute', top: 0, left: 0, right: 0, paddingBottom: 12,
  },
  headerRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingTop: 8,
  },
  headerBtn: { width: 36, alignItems: 'center' },
  headerText: { flex: 1, alignItems: 'center' },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  description: { fontSize: 12, marginTop: 2, textAlign: 'center' },
  suggestBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12,
  },
  suggestText: { fontSize: 10, fontWeight: '700' },
  suggested: {
    alignSelf: 'flex-end', marginTop: 10, marginRight: 12, padding: 12, borderRadius: 16, maxWidth: 220,
  },
  suggestedLabel: { fontSize: 10, fontWeight: '700', marginBottom: 8 },
  suggestedRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  suggestedSwatch: {
    width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
  },
  panel: {
    paddingHorizontal: 16, paddingTop: 14, gap: 12, borderTopWidth: 1,
  },
  panelLabel: {
    fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5,
  },
  swatchRow: { alignItems: 'flex-start', gap: 8, paddingBottom: 2 },
  addSwatch: {
    width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center',
  },
  divider: {
    width: 1, height: 32, alignSelf: 'center', marginHorizontal: 4,
  },
  swatchItem: { width: 56, alignItems: 'center', gap: 4 },
  swatch: {
    width: 48, height: 48, borderRadius: 24, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
  },
  swatchName: { fontSize: 9, textAlign: 'center', width: '100%' },
  swatchNameOn: { fontWeight: '700' },
  liveBtn: {
    alignItems: 'center', justifyContent: 'center', paddingVertical: 16, borderRadius: 16, marginBottom: 8,
  },
  liveText: { fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.5 },
});

export default LiveColorScanner;
