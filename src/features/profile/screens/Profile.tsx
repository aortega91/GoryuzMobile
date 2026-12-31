import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import auth from '@react-native-firebase/auth';

import AuthedImage from '@components/AuthedImage';
import Touchable from '@components/Touchable';
import PermissionModal from '@components/PermissionModal';
import SubmodulesCoachMark, { SubmoduleHintItem } from '@components/SubmodulesCoachMark';
import { RootState, AppDispatch } from '@utilities/store';
import { logError } from '@utilities/crashlytics';
import { teardownPush } from '@utilities/push';
import { clearSession } from '@features/auth/sessionSlice';
import { updateProfileLocally, loadProfile } from '@features/home/profileSlice';
import { setThemeId } from '@utilities/appThemeSlice';
import { THEME_ORDER, BRAND_PALETTES } from '@theme/palettes';
import useCameraPermission from '@hooks/useCameraPermission';
import {
  AlertCircleIcon,
  CameraIcon,
  CheckIcon,
  ChevronRightIcon,
  CrownIcon,
  AlertTriangleIcon,
  ChevronDownIcon,
  FileTextIcon,
  GemIcon,
  LockIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  SmileIcon,
  TrashIcon,
  UserIcon,
} from '@assets/icons';

import useProfileTheme from '@hooks/useProfileTheme';
import { adPrivacyOptionsRequired, showAdPrivacyOptions } from '@features/ads/adsService';
import toast from '@utilities/toast';
import { purchasesEnabled } from '@utilities/purchases';
import { ApiError } from '@api/client';
import { planNameOf, usePricing } from '@utilities/pricing';
import {
  ALIAS_MAX_LENGTH,
  NICKNAME_MAX_LENGTH,
  checkNicknameAvailability,
  deleteAccount,
  isValidNickname,
  normalizeNickname,
  updateProfile,
} from '../api/profileUpdateApi';
import LegalDocumentView from '../components/LegalDocumentView';
import PushNotificationsSection from '../components/PushNotificationsSection';
import { PRIVACY_POLICY, TERMS_AND_CONDITIONS } from '../legal';
import {
  COUNTRIES,
  CountryCode,
  PHONE_NUMBER_REGEX,
  countryForDial,
  dialForCountry,
  splitPhone,
} from '../countries';

// ─── Option types ─────────────────────────────────────────────────────────────

interface PickerOption {
  value: string;
  label: string;
}

type ActivePicker = 'gender' | 'language' | 'currency' | 'phoneCountry' | null;
type ActiveConfirm = 'deleteAccount' | null;
export type ProfileTab = 'account' | 'app' | 'subscription';
type NicknameStatus = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';
type LegalDoc = 'terms' | 'privacy' | null;

// ─── Plan helpers ─────────────────────────────────────────────────────────────

// The plan's visible name is the one edited in the backoffice (/pricing). The
// translations are only a placeholder until the tarifario has loaded.
function getPlanName(plan: string, t: (key: string) => string): string {
  const fromTarifario = planNameOf(plan);
  if (fromTarifario) return fromTarifario;
  if (plan === 'vip') return t('profile.planVip');
  if (plan === 'standard') return t('profile.planStandard');
  return t('profile.planFree');
}

// ─── PickerModal ──────────────────────────────────────────────────────────────

interface PickerModalProps {
  visible: boolean;
  title: string;
  options: PickerOption[];
  selected: string;
  onSelect: (value: string) => void;
  onClose: () => void;
  colors: ReturnType<typeof useProfileTheme>['profile'];
}

function PickerModal({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
  colors,
}: PickerModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[pickerStyles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
          <TouchableWithoutFeedback>
            <View style={[pickerStyles.container, { backgroundColor: colors.modalBackground }]}>
              <View style={[pickerStyles.header, { borderBottomColor: colors.divider }]}>
                <Text style={[pickerStyles.title, { color: colors.sectionTitle }]}>
                  {title}
                </Text>
              </View>
              {options.map(opt => (
                <Touchable
                  key={opt.value}
                  style={[
                    pickerStyles.option,
                    selected === opt.value && {
                      backgroundColor: colors.pickerActiveBackground,
                    },
                  ]}
                  onPress={() => {
                    onSelect(opt.value);
                    onClose();
                  }}
                  borderRadius={8}
                >
                  <Text
                    style={[
                      pickerStyles.optionText,
                      { color: selected === opt.value ? colors.primary : colors.textPrimary },
                      selected === opt.value
                        ? pickerStyles.optionTextSelected
                        : pickerStyles.optionTextDefault,
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {selected === opt.value && (
                    <CheckIcon size={16} color={colors.primary} />
                  )}
                </Touchable>
              ))}
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const pickerStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  container: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    marginHorizontal: 8,
    marginVertical: 2,
    borderRadius: 8,
  },
  optionText: {
    fontSize: 15,
  },
  optionTextSelected: {
    fontWeight: '600',
  },
  optionTextDefault: {
    fontWeight: '400',
  },
});

// ─── ConfirmModal ─────────────────────────────────────────────────────────────

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  isDanger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  colors: ReturnType<typeof useProfileTheme>['profile'];
}

function ConfirmModal({
  visible,
  title,
  description,
  confirmLabel,
  cancelLabel,
  isDanger,
  onConfirm,
  onCancel,
  colors,
}: ConfirmModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <TouchableWithoutFeedback onPress={onCancel}>
        <View style={[pickerStyles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
          <TouchableWithoutFeedback>
            <View style={[confirmStyles.container, { backgroundColor: colors.modalBackground }]}>
              <Text
                style={[
                  confirmStyles.title,
                  { color: isDanger ? colors.danger : colors.sectionTitle },
                ]}
              >
                {title}
              </Text>
              <Text style={[confirmStyles.desc, { color: colors.textSecondary }]}>
                {description}
              </Text>
              <View style={confirmStyles.buttons}>
                <Touchable
                  style={[
                    confirmStyles.btn,
                    confirmStyles.btnSecondary,
                    {
                      borderColor: colors.divider,
                      backgroundColor: colors.buttonSecondaryBackground,
                    },
                  ]}
                  onPress={onCancel}
                  borderRadius={12}
                >
                  <Text style={[confirmStyles.btnText, { color: colors.textPrimary }]}>
                    {cancelLabel}
                  </Text>
                </Touchable>
                <Touchable
                  style={[
                    confirmStyles.btn,
                    {
                      backgroundColor: isDanger
                        ? colors.dangerButtonBackground
                        : colors.primary,
                    },
                  ]}
                  onPress={onConfirm}
                  borderRadius={12}
                >
                  <Text style={[confirmStyles.btnText, { color: colors.white }]}>
                    {confirmLabel}
                  </Text>
                </Touchable>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const confirmStyles = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: 20,
    padding: 24,
    gap: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  desc: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  buttons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  btn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSecondary: {
    borderWidth: 1,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});

// ─── SectionCard ──────────────────────────────────────────────────────────────

interface SectionCardProps {
  title: string;
  children: React.ReactNode;
  colors: ReturnType<typeof useProfileTheme>['profile'];
  style?: object;
}

function SectionCard({ title, children, colors, style }: SectionCardProps) {
  return (
    <View
      style={[
        sectionStyles.card,
        { backgroundColor: colors.cardBackground, borderColor: colors.cardBorder },
        style,
      ]}
    >
      <Text style={[sectionStyles.title, { color: colors.sectionTitle }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const sectionStyles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    gap: 16,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
});

// ─── PickerRow ────────────────────────────────────────────────────────────────

interface PickerRowProps {
  label: string;
  value: string;
  onPress: () => void;
  colors: ReturnType<typeof useProfileTheme>['profile'];
  disabled?: boolean;
}

function PickerRow({ label, value, onPress, colors, disabled }: PickerRowProps) {
  return (
    <View style={fieldStyles.wrapper}>
      <Text style={[fieldStyles.label, { color: colors.fieldLabel }]}>{label}</Text>
      <Touchable
        style={[
          fieldStyles.pickerRow,
          { backgroundColor: colors.inputBackground, borderColor: colors.inputBorder },
          disabled && styles.disabled,
        ]}
        onPress={onPress}
        disabled={disabled}
        borderRadius={10}
      >
        <Text style={[fieldStyles.pickerValue, { color: colors.textPrimary }]}>
          {value}
        </Text>
        <ChevronDownIcon size={16} color={colors.iconSecondary} />
      </Touchable>
    </View>
  );
}

// ─── ReadonlyField ────────────────────────────────────────────────────────────

interface ReadonlyFieldProps {
  label: string;
  value: string;
  hint?: string;
  colors: ReturnType<typeof useProfileTheme>['profile'];
}

function ReadonlyField({ label, value, hint, colors }: ReadonlyFieldProps) {
  return (
    <View style={fieldStyles.wrapper}>
      <Text style={[fieldStyles.label, { color: colors.fieldLabel }]}>{label}</Text>
      <View
        style={[
          fieldStyles.readonlyBox,
          {
            backgroundColor: colors.fieldReadonlyBackground,
            borderColor: colors.inputBorder,
          },
        ]}
      >
        <Text style={[fieldStyles.readonlyText, { color: colors.fieldReadonlyText }]}>
          {value}
        </Text>
      </View>
      {hint ? (
        <Text style={[fieldStyles.hint, { color: colors.textSecondary }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

const fieldStyles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  pickerValue: {
    flex: 1,
    fontSize: 15,
  },
  readonlyBox: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  readonlyText: {
    fontSize: 15,
  },
  hint: {
    fontSize: 12,
    lineHeight: 16,
  },
});

// ─── Main component ────────────────────────────────────────────────────────────

interface ProfileProps {
  /** Tab to show on entry; a new `n` re-applies it while Profile is already open. */
  entry?: { tab: ProfileTab; n: number };
  onViewPlans?: () => void;
}

function Profile({ onViewPlans, entry }: ProfileProps) {
  const theme = useProfileTheme();
  const pt = theme.profile;
  const { t, i18n } = useTranslation();

  const dispatch = useDispatch<AppDispatch>();
  const insets = useSafeAreaInsets();
  const submodulesBarHeight = 56 + insets.bottom;

  const profile = useSelector((state: RootState) => state.profile.data);
  const user = useSelector((state: RootState) => state.session.user);
  const themeId = useSelector((state: RootState) => state.appTheme.themeId);

  // Editable local state
  const [alias, setAlias] = useState(profile?.alias ?? '');
  const [nickname, setNickname] = useState(profile?.nickname ?? '');
  const [nicknameStatus, setNicknameStatus] = useState<NicknameStatus>('idle');
  // Phone: dial code and national number are stored apart (zena). Profiles
  // from before the code had its own column keep it inside `phone`.
  const savedPhone = useMemo(() => {
    const split = splitPhone(profile?.phone, profile?.country);
    return { dial: profile?.phoneCountryCode || split.dial, number: split.number };
  }, [profile?.phone, profile?.phoneCountryCode, profile?.country]);
  const [phone, setPhone] = useState(savedPhone.number);
  const [phoneCountry, setPhoneCountry] = useState<CountryCode>(
    () => countryForDial(savedPhone.dial, profile?.country),
  );
  const [phoneInvalid, setPhoneInvalid] = useState(false);
  const [gender, setGender] = useState(profile?.gender ?? 'neutral');
  const [aiName, setAiName] = useState(profile?.aiName ?? 'GORYUZ');
  const [language, setLanguage] = useState(profile?.language ?? 'es');
  const [currency, setCurrency] = useState(profile?.currency || 'USD');
  const [localAvatarUri, setLocalAvatarUri] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [openLegalDoc, setOpenLegalDoc] = useState<LegalDoc>(null);

  // Sync editable fields when profile loads (profile may arrive after first render)
  const profileId = profile?.id;
  useEffect(() => {
    if (!profile) return;
    setAlias(profile.alias ?? '');
    setNickname(profile.nickname ?? '');
    setPhone(savedPhone.number);
    setPhoneCountry(countryForDial(savedPhone.dial, profile.country));
    setGender(profile.gender ?? 'neutral');
    setAiName(profile.aiName ?? 'GORYUZ');
    setLanguage(profile.language ?? 'es');
    setCurrency(profile.currency || 'USD');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  // UI state
  const [activePicker, setActivePicker] = useState<ActivePicker>(null);
  const [activeConfirm, setActiveConfirm] = useState<ActiveConfirm>(null);
  const [isDangerOpen, setIsDangerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>(entry?.tab ?? 'account');
  useEffect(() => {
    if (entry) setActiveTab(entry.tab);
  }, [entry]);

  const [isRefreshing, setIsRefreshing] = useState(false);

  const {
    openCamera,
    openGallery,
    blockedPermission,
    dismissPermissionModal,
    handleOpenSettings,
  } = useCameraPermission();

  const skipNextAutoSaveRef = useRef(false);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const result = await dispatch(loadProfile());
      if (loadProfile.fulfilled.match(result)) {
        const fresh = result.payload;
        skipNextAutoSaveRef.current = true;
        setAlias(fresh.alias ?? '');
        setNickname(fresh.nickname ?? '');
        const freshPhone = splitPhone(fresh.phone, fresh.country);
        setPhone(freshPhone.number);
        setPhoneCountry(countryForDial(fresh.phoneCountryCode || freshPhone.dial, fresh.country));
        setGender(fresh.gender ?? 'neutral');
        setAiName(fresh.aiName ?? 'GORYUZ');
        setLanguage(fresh.language ?? 'es');
        setCurrency(fresh.currency || 'USD');
        languageRef.current = fresh.language ?? 'es';
        currencyRef.current = fresh.currency || 'USD';
        if (fresh.language && fresh.language !== i18n.language) {
          i18n.changeLanguage(fresh.language);
        }
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [dispatch]); // eslint-disable-line react-hooks/exhaustive-deps

  const isFirstRender = useRef(true);

  // ─── Auto-save ──────────────────────────────────────────────────────────────

  const isPhoneValid = (value: string) => !value.trim() || PHONE_NUMBER_REGEX.test(value.trim());

  /** The phone fields for a save: an invalid number keeps the stored one. */
  const phonePayload = () => (isPhoneValid(phone)
    ? { phone: phone.trim(), phoneCountryCode: dialForCountry(phoneCountry) }
    : { phone: savedPhone.number, phoneCountryCode: savedPhone.dial });

  // Refs so debounced effect always reads latest language/currency without
  // them being in its dep array (language and currency save immediately).
  const languageRef = useRef(language);
  const currencyRef = useRef(currency);
  useEffect(() => { languageRef.current = language; }, [language]);
  useEffect(() => { currencyRef.current = currency; }, [currency]);

  // Debounced auto-save for text fields (alias, phone, gender, aiName).
  // The @nickname is NOT part of it: it is unique and validated server-side
  // (400 invalid / 409 taken), so it saves on its own on blur once the
  // availability check has confirmed it — mirror of zena ProfileView.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    // Only save what actually differs from the stored profile, so the
    // post-load field sync doesn't fire a redundant POST.
    const hasChanges = !profile
      || alias.trim() !== (profile.alias ?? '').trim()
      || phone.trim() !== savedPhone.number
      || dialForCountry(phoneCountry) !== savedPhone.dial
      || gender !== (profile.gender ?? 'neutral')
      || aiName !== (profile.aiName ?? 'GORYUZ');
    if (!hasChanges) return;
    // An invalid number is flagged and not saved; the rest waits for it.
    if (!isPhoneValid(phone)) {
      setPhoneInvalid(true);
      return;
    }
    setPhoneInvalid(false);

    const timer = setTimeout(async () => {
      if (isSaving) return;
      if (skipNextAutoSaveRef.current) {
        skipNextAutoSaveRef.current = false;
        return;
      }
      setIsSaving(true);
      try {
        const updated = await updateProfile({
          // Saved trimmed: " " must not count as an alias (zena).
          alias: alias.trim(),
          ...phonePayload(),
          gender: (gender as 'male' | 'female' | 'neutral') || undefined,
          aiName,
          language: languageRef.current,
          currency: currencyRef.current,
        });
        dispatch(updateProfileLocally(updated));
        toast.success(t('profile.saved'));
      } catch (err) {
        logError(err, 'profile:autosave');
        Alert.alert(t('common.error'), t('profile.errorUpdate'));
      } finally {
        setIsSaving(false);
      }
    }, 1200);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alias, phone, phoneCountry, gender, aiName]);

  // ─── Nickname (@handle) availability — mirror of zena ProfileView ──────────

  const nicknameChanged = normalizeNickname(nickname) !== (profile?.nickname ?? '');

  useEffect(() => {
    const value = normalizeNickname(nickname);

    if (!nicknameChanged) {
      setNicknameStatus('idle');
      return undefined;
    }
    if (!isValidNickname(value)) {
      setNicknameStatus('invalid');
      return undefined;
    }

    setNicknameStatus('checking');
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { available } = await checkNicknameAvailability(value);
        if (!cancelled) setNicknameStatus(available ? 'available' : 'taken');
      } catch {
        // Already logged by the API client; fall back to neutral state.
        if (!cancelled) setNicknameStatus('idle');
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [nickname, nicknameChanged]);

  const handleNicknameBlur = useCallback(async () => {
    // Only save what the server already confirmed as free; taken/invalid keeps
    // the message on screen.
    if (nicknameStatus !== 'available') return;
    setIsSaving(true);
    try {
      // The server re-checks: someone may have taken it since — then 409.
      const updated = await updateProfile({ nickname: normalizeNickname(nickname) });
      dispatch(updateProfileLocally(updated));
      setNicknameStatus('idle');
      toast.success(t('profile.saved'));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 409 || err.status === 400)) {
        setNicknameStatus(err.status === 409 ? 'taken' : 'invalid');
      } else {
        logError(err, 'profile:nickname');
        Alert.alert(t('common.error'), t('profile.errorUpdate'));
      }
    } finally {
      setIsSaving(false);
    }
  }, [nicknameStatus, nickname, dispatch, t]);

  // Immediate save for picker fields (language, currency).
  const savePickerField = useCallback(async (newLanguage: string, newCurrency: string) => {
    setIsSaving(true);
    try {
      const updated = await updateProfile({
        alias: alias.trim(),
        ...phonePayload(),
        gender: (gender as 'male' | 'female' | 'neutral') || undefined,
        aiName,
        language: newLanguage,
        currency: newCurrency,
      });
      dispatch(updateProfileLocally(updated));
      if (newLanguage !== i18n.language) {
        i18n.changeLanguage(newLanguage);
      }
      toast.success(t('profile.saved'));
    } catch (err) {
      logError(err, 'profile:autosave');
      Alert.alert(t('common.error'), t('profile.errorUpdate'));
    } finally {
      setIsSaving(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alias, phone, phoneCountry, gender, aiName, dispatch, t]);

  // ─── Option lists ────────────────────────────────────────────────────────────

  const genderOptions: PickerOption[] = [
    { value: 'female', label: t('profile.genderFemale') },
    { value: 'male', label: t('profile.genderMale') },
    { value: 'neutral', label: t('profile.genderNeutral') },
  ];

  const languageOptions: PickerOption[] = [
    { value: 'es', label: t('profile.languageEs') },
    { value: 'en', label: t('profile.languageEn') },
    { value: 'pt', label: t('profile.languagePt') },
  ];

  const currencyOptions: PickerOption[] = [
    { value: 'USD', label: t('profile.currencyUSD') },
    { value: 'CAD', label: t('profile.currencyCAD') },
    { value: 'BRL', label: t('profile.currencyBRL') },
    { value: 'MXN', label: t('profile.currencyMXN') },
    { value: 'COP', label: t('profile.currencyCOP') },
    { value: 'CLP', label: t('profile.currencyCLP') },
  ];

  // Same countries as the currencies above (zena `COUNTRIES`).
  const phoneCountryOptions: PickerOption[] = COUNTRIES.map(country => ({
    value: country.code,
    label: `${t(`profile.country${country.code}`)} (${country.dial})`,
  }));

  const getLabelForValue = (
    options: PickerOption[],
    value: string,
  ): string => options.find(o => o.value === value)?.label ?? value;

  // ─── Actions ─────────────────────────────────────────────────────────────────

  const handleConfirmDeleteAccount = useCallback(async () => {
    setActiveConfirm(null);
    try {
      await deleteAccount();
      await teardownPush();
      await auth().signOut();
      dispatch(clearSession());
    } catch (err) {
      logError(err, 'profile:deleteAccount');
      Alert.alert(t('common.error'), t('profile.errorUpdate'));
    }
  }, [dispatch, t]);

  // Only where the law asks for it (e.g. EEA): the ads consent, editable.
  const [adPrivacy, setAdPrivacy] = useState(false);
  useEffect(() => {
    adPrivacyOptionsRequired()
      .then(setAdPrivacy)
      .catch(err => logError(err, 'profile/adPrivacy'));
  }, []);
  const openAdPrivacy = () => {
    showAdPrivacyOptions().catch(err => {
      logError(err, 'profile/adPrivacyForm');
      toast.error(t('ads.privacyError'));
    });
  };

  const closeLegalDoc = useCallback(() => setOpenLegalDoc(null), []);

  // ─── Avatar upload ────────────────────────────────────────────────────────────

  const uploadAvatar = useCallback(async (base64: string, mimeType: string) => {
    const dataUri = `data:${mimeType};base64,${base64}`;
    setLocalAvatarUri(dataUri);
    setIsUploadingAvatar(true);
    try {
      const updated = await updateProfile({ avatarUrl: dataUri });
      dispatch(updateProfileLocally(updated));
    } catch (err) {
      setLocalAvatarUri(null);
      logError(err, 'profile:avatar-upload');
      Alert.alert(t('common.error'), t('profile.errorUpdate'));
    } finally {
      setIsUploadingAvatar(false);
    }
  }, [dispatch, t]);

  const handleAvatarPress = useCallback(() => {
    Alert.alert(
      t('profile.changePhoto'),
      undefined,
      [
        {
          text: t('collection.addFromCamera'),
          onPress: async () => {
            const result = await openCamera();
            if (result.status !== 'success') return;
            const asset = result.response.assets?.[0];
            if (asset?.base64) {
              uploadAvatar(asset.base64, asset.type ?? 'image/jpeg');
            }
          },
        },
        {
          text: t('collection.addFromGallery'),
          onPress: async () => {
            const result = await openGallery();
            if (result.status !== 'success') return;
            const asset = result.response.assets?.[0];
            if (asset?.base64) {
              uploadAvatar(asset.base64, asset.type ?? 'image/jpeg');
            }
          },
        },
        { text: t('common.cancel'), style: 'cancel' },
      ],
    );
  }, [t, openCamera, openGallery, uploadAvatar]);

  // ─── Derived values ───────────────────────────────────────────────────────────

  const avatarUrl = localAvatarUri ?? profile?.avatarUrl ?? user?.photoURL ?? null;
  const nameInitial = (profile?.name ?? user?.displayName ?? '?').charAt(0).toUpperCase();
  usePricing(); // re-render when the tarifario (plan names) arrives
  const planName = getPlanName(profile?.plan ?? 'free', t);
  const isPremium = profile?.plan && profile.plan !== 'free';
  const nicknameHasError = nicknameStatus === 'taken' || nicknameStatus === 'invalid';
  const nicknameFeedbackText = {
    idle: t('profile.usernameHint'),
    checking: t('profile.usernameChecking'),
    available: t('profile.usernameAvailable'),
    taken: t('profile.usernameTaken'),
    invalid: t('profile.usernameInvalid'),
  }[nicknameStatus];
  let nicknameFeedbackColor = pt.textSecondary;
  if (nicknameHasError) nicknameFeedbackColor = pt.danger;
  else if (nicknameStatus === 'available') nicknameFeedbackColor = pt.success;
  const renewalDate = profile?.stripeCurrentPeriodEnd
    ? new Date(profile.stripeCurrentPeriodEnd).toLocaleDateString(language, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null;

  // ─── Bottom submodules bar (account/app/subscription — mobile only) ──────────

  const profileTabs: (SubmoduleHintItem & { id: ProfileTab })[] = [
    {
      id: 'account',
      Icon: UserIcon,
      label: t('profile.tabAccount'),
      hint: t('profile.hintAccount'),
    },
    {
      id: 'app',
      Icon: SlidersHorizontalIcon,
      label: t('profile.tabApp'),
      hint: t('profile.hintApp'),
    },
    {
      id: 'subscription',
      Icon: CrownIcon,
      label: t('profile.tabSubscription'),
      hint: t('profile.hintSubscription'),
    },
  ];

  return (
    <View style={[styles.root, { backgroundColor: pt.background }]}>
      {/* Save toast */}

      <View style={styles.safeArea}>
        {/* Header */}
        <View
          style={[
            styles.header,
            {
              backgroundColor: pt.headerBackground,
              borderBottomColor: pt.headerBorder,
            },
          ]}
        >
          <Text style={[styles.headerTitle, { color: pt.headerTitle }]}>
            {t('profile.title')}
          </Text>
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: submodulesBarHeight + 32 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={handleRefresh}
                tintColor={pt.primary}
              />
            }
          >
            {activeTab === 'account' && (
            <>
            {/* ── Avatar ── */}
            <View style={styles.avatarSection}>
              <Touchable
                style={styles.avatarWrapper}
                borderRadius={52}
                onPress={handleAvatarPress}
                disabled={isUploadingAvatar}
              >
                {avatarUrl ? (
                  <AuthedImage data={avatarUrl} style={styles.avatar} />
                ) : (
                  <View
                    style={[
                      styles.avatar,
                      styles.avatarPlaceholder,
                      { backgroundColor: pt.primary },
                    ]}
                  >
                    <Text style={styles.avatarInitial}>{nameInitial}</Text>
                  </View>
                )}
                <View style={[styles.avatarOverlay, isUploadingAvatar && styles.avatarOverlayLoading]}>
                  <CameraIcon size={16} color="#FFFFFF" />
                </View>
              </Touchable>

              <View
                style={[
                  styles.gemBadge,
                  { backgroundColor: pt.gemBadgeBackground, borderColor: pt.gemBadgeBorder },
                ]}
              >
                <GemIcon size={12} color={pt.gemBadgeText} strokeWidth={2} />
                <Text style={[styles.gemBadgeText, { color: pt.gemBadgeText }]}>
                  {t('profile.avatarGemCost')}
                </Text>
              </View>
              <Text style={[styles.avatarHint, { color: pt.textSecondary }]}>
                {t('profile.avatarHint')}
              </Text>
            </View>

            {/* ── Datos personales ── */}
            <SectionCard title={t('profile.personalInfo')} colors={pt}>
              <ReadonlyField
                label={t('profile.name')}
                value={profile?.name ?? user?.displayName ?? '—'}
                hint={t('profile.fieldReadonly')}
                colors={pt}
              />
              {/* Alias: the name comes locked from the account, so this is how
                  the user chooses what the app calls her. Empty = her name. */}
              <View style={fieldStyles.wrapper}>
                <View style={fieldStyles.labelRow}>
                  <SmileIcon size={13} color={pt.iconSecondary} />
                  <Text style={[fieldStyles.label, { color: pt.fieldLabel }]}>
                    {t('profile.alias')}
                  </Text>
                </View>
                <TextInput
                  style={[
                    styles.textInputStandalone,
                    {
                      color: pt.inputText,
                      backgroundColor: pt.inputBackground,
                      borderColor: pt.inputBorder,
                    },
                    isSaving && styles.disabled,
                  ]}
                  value={alias}
                  onChangeText={setAlias}
                  editable={!isSaving}
                  maxLength={ALIAS_MAX_LENGTH}
                  placeholder={t('profile.aliasPlaceholder')}
                  placeholderTextColor={pt.iconSecondary}
                />
                <Text style={[fieldStyles.hint, { color: pt.textSecondary }]}>
                  {t('profile.aliasHint')}
                </Text>
              </View>

              <ReadonlyField
                label={t('profile.email')}
                value={profile?.email ?? user?.email ?? '—'}
                colors={pt}
              />

              <View style={fieldStyles.wrapper}>
                <Text style={[fieldStyles.label, { color: pt.fieldLabel }]}>
                  {t('profile.username')}
                </Text>
                <View
                  style={[
                    styles.usernameRow,
                    {
                      backgroundColor: pt.inputBackground,
                      borderColor: nicknameHasError ? pt.danger : pt.inputBorder,
                    },
                  ]}
                >
                  <Text style={[styles.atSign, { color: pt.iconSecondary }]}>@</Text>
                  <TextInput
                    style={[styles.textInput, { color: pt.inputText }, isSaving && styles.disabled]}
                    value={nickname}
                    onChangeText={text => setNickname(normalizeNickname(text))}
                    onBlur={handleNicknameBlur}
                    editable={!isSaving}
                    maxLength={NICKNAME_MAX_LENGTH}
                    placeholder={t('profile.usernamePlaceholder')}
                    placeholderTextColor={pt.iconSecondary}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  {nicknameStatus === 'checking' && (
                    <ActivityIndicator size="small" color={pt.iconSecondary} />
                  )}
                  {nicknameStatus === 'available' && (
                    <CheckIcon size={14} color={pt.success} />
                  )}
                  {nicknameHasError && <AlertCircleIcon size={14} color={pt.danger} />}
                </View>
                <Text
                  style={[
                    fieldStyles.hint,
                    { color: nicknameFeedbackColor },
                  ]}
                >
                  {nicknameFeedbackText}
                </Text>
              </View>

              <View style={fieldStyles.wrapper}>
                <Text style={[fieldStyles.label, { color: pt.fieldLabel }]}>
                  {t('profile.phone')}
                </Text>
                <View style={styles.phoneRow}>
                  <Touchable
                    onPress={() => setActivePicker('phoneCountry')}
                    disabled={isSaving}
                    borderRadius={10}
                    accessibilityLabel={t('profile.countryCode')}
                    style={[
                      fieldStyles.pickerRow,
                      styles.phoneCode,
                      { backgroundColor: pt.inputBackground, borderColor: pt.inputBorder },
                      isSaving && styles.disabled,
                    ]}
                  >
                    <Text style={[fieldStyles.pickerValue, { color: pt.textPrimary }]}>
                      {`${phoneCountry} ${dialForCountry(phoneCountry)}`}
                    </Text>
                    <ChevronDownIcon size={16} color={pt.iconSecondary} />
                  </Touchable>
                  <TextInput
                    style={[
                      styles.textInputStandalone,
                      styles.phoneNumber,
                      {
                        color: pt.inputText,
                        backgroundColor: pt.inputBackground,
                        borderColor: phoneInvalid ? pt.danger : pt.inputBorder,
                      },
                      isSaving && styles.disabled,
                    ]}
                    value={phone}
                    onChangeText={value => {
                      setPhone(value);
                      if (phoneInvalid && isPhoneValid(value)) setPhoneInvalid(false);
                    }}
                    editable={!isSaving}
                    placeholder={t('profile.phonePlaceholder')}
                    placeholderTextColor={pt.iconSecondary}
                    keyboardType="phone-pad"
                    accessibilityLabel={t('profile.phoneNumber')}
                  />
                </View>
                {phoneInvalid && (
                  <Text style={[fieldStyles.hint, { color: pt.danger }]}>{t('profile.phoneInvalid')}</Text>
                )}
              </View>

              <PickerRow
                label={t('profile.gender')}
                value={getLabelForValue(genderOptions, gender)}
                onPress={() => setActivePicker('gender')}
                disabled={isSaving}
                colors={pt}
              />
            </SectionCard>

            {/* ── Legal ── */}
            <SectionCard title={t('profile.legal')} colors={pt}>
              <Text style={[styles.sectionDescription, { color: pt.textSecondary }]}>
                {t('profile.legalDescription')}
              </Text>
              {[
                { id: 'terms' as const, Icon: FileTextIcon, label: t('profile.termsTitle') },
                { id: 'privacy' as const, Icon: LockIcon, label: t('profile.privacyTitle') },
              ].map(({ id, Icon, label }) => (
                <Touchable
                  key={id}
                  style={[styles.legalRow, { borderColor: pt.legalRowBorder }]}
                  onPress={() => setOpenLegalDoc(id)}
                  borderRadius={12}
                >
                  <View style={[styles.legalRowIcon, { backgroundColor: pt.legalIconBackground }]}>
                    <Icon size={18} color={pt.legalIcon} />
                  </View>
                  <Text style={[styles.legalRowLabel, { color: pt.textPrimary }]}>{label}</Text>
                  <ChevronRightIcon size={16} color={pt.iconSecondary} />
                </Touchable>
              ))}
              {adPrivacy && (
                <Touchable
                  style={[styles.legalRow, { borderColor: pt.legalRowBorder }]}
                  onPress={openAdPrivacy}
                  borderRadius={12}
                >
                  <View style={[styles.legalRowIcon, { backgroundColor: pt.legalIconBackground }]}>
                    <ShieldCheckIcon size={18} color={pt.legalIcon} />
                  </View>
                  <Text style={[styles.legalRowLabel, { color: pt.textPrimary }]}>{t('ads.privacyTitle')}</Text>
                  <ChevronRightIcon size={16} color={pt.iconSecondary} />
                </Touchable>
              )}
            </SectionCard>
            </>
            )}

            {/* ── Suscripción ── */}
            {activeTab === 'subscription' && (
            <SectionCard title={t('profile.subscription')} colors={pt}>
              <View style={styles.planRow}>
                <View
                  style={[
                    styles.planBadge,
                    {
                      backgroundColor: isPremium
                        ? pt.planBadgePremiumBackground
                        : pt.planBadgeFreeBackground,
                      borderColor: isPremium
                        ? pt.planBadgePremiumBorder
                        : pt.cardBorder,
                    },
                  ]}
                >
                  <CrownIcon
                    size={14}
                    color={isPremium ? pt.planBadgePremiumText : pt.planBadgeFreeText}
                  />
                  <Text
                    style={[
                      styles.planBadgeText,
                      {
                        color: isPremium
                          ? pt.planBadgePremiumText
                          : pt.planBadgeFreeText,
                      },
                    ]}
                  >
                    {planName}
                  </Text>
                </View>
                {renewalDate && (
                  <Text style={[styles.renewalText, { color: pt.textSecondary }]}>
                    {t('profile.renewal')}: {renewalDate}
                  </Text>
                )}
              </View>

              {/* Cancelling the subscription is intentionally not offered in
                  the app (client requirement) — only the detail view. */}
              {purchasesEnabled && (
              <View style={styles.subscriptionButtons}>
                <Touchable
                  style={[
                    styles.subscriptionBtn,
                    { backgroundColor: pt.primarySoft },
                  ]}
                  onPress={onViewPlans}
                  borderRadius={10}
                >
                  <Text style={[styles.subscriptionBtnText, { color: pt.primary }]}>
                    {t('profile.viewDetail')}
                  </Text>
                </Touchable>
              </View>
              )}
            </SectionCard>
            )}

            {/* ── Preferencias ── */}
            {activeTab === 'app' && (
            <>
            <SectionCard title={t('profile.preferences')} colors={pt}>
              <View style={fieldStyles.wrapper}>
                <Text style={[fieldStyles.label, { color: pt.fieldLabel }]}>
                  {t('profile.aiName')}
                </Text>
                <TextInput
                  style={[
                    styles.textInputStandalone,
                    {
                      color: pt.inputText,
                      backgroundColor: pt.inputBackground,
                      borderColor: pt.inputBorder,
                    },
                    isSaving && styles.disabled,
                  ]}
                  value={aiName}
                  onChangeText={setAiName}
                  editable={!isSaving}
                  placeholder="GORYUZ"
                  placeholderTextColor={pt.iconSecondary}
                />
              </View>

              <PickerRow
                label={t('profile.language')}
                value={getLabelForValue(languageOptions, language)}
                onPress={() => setActivePicker('language')}
                disabled={isSaving}
                colors={pt}
              />

              <PickerRow
                label={t('profile.currency')}
                value={getLabelForValue(currencyOptions, currency)}
                onPress={() => setActivePicker('currency')}
                disabled={isSaving}
                colors={pt}
              />
            </SectionCard>

            {/* ── Notificaciones push (zena: between preferences and theme) ── */}
            {profile && (
              <SectionCard title={t('profile.pushTitle')} colors={pt}>
                <PushNotificationsSection profile={profile} />
              </SectionCard>
            )}

            {/* ── Tema ── */}
            <SectionCard title={t('profile.appTheme')} colors={pt}>
              <Text style={[styles.themeDescription, { color: pt.textSecondary }]}>
                {t('profile.appThemeDescription')}
              </Text>
              <View style={styles.themeRow}>
                {THEME_ORDER.map(id => {
                  const palette = BRAND_PALETTES[id];
                  const active = themeId === id;
                  return (
                    <Touchable
                      key={id}
                      style={[
                        styles.themeCard,
                        {
                          backgroundColor: pt.themePickerCardBackground,
                          borderColor: active
                            ? pt.themePickerCardActiveBorder
                            : pt.themePickerCardBorder,
                          borderWidth: active ? 2 : 1,
                        },
                      ]}
                      borderRadius={10}
                      accessibilityLabel={t(palette.labelKey)}
                      onPress={() => dispatch(setThemeId(id))}
                    >
                      <View style={styles.themeSwatchRow}>
                        <View
                          style={[styles.themeSwatchDot, { backgroundColor: palette.swatch[0] }]}
                        />
                        <View
                          style={[
                            styles.themeSwatchDot,
                            styles.themeSwatchDotOverlap,
                            { backgroundColor: palette.swatch[1] },
                          ]}
                        />
                      </View>
                      <Text
                        style={[styles.themeCardLabel, { color: pt.themePickerLabel }]}
                        numberOfLines={1}
                      >
                        {t(palette.labelKey)}
                      </Text>
                    </Touchable>
                  );
                })}
              </View>
            </SectionCard>
            </>
            )}

            {/* ── Zona de peligro ── */}
            {activeTab === 'account' && (
            <View
              style={[
                styles.dangerCard,
                {
                  backgroundColor: pt.dangerCardBackground,
                  borderColor: pt.dangerCardBorder,
                },
              ]}
            >
              <Touchable
                style={styles.dangerHeader}
                onPress={() => setIsDangerOpen(prev => !prev)}
                borderRadius={14}
              >
                <View style={styles.dangerHeaderLeft}>
                  <AlertTriangleIcon size={18} color={pt.dangerTitle} />
                  <Text style={[styles.dangerTitle, { color: pt.dangerTitle }]}>
                    {t('profile.dangerZone')}
                  </Text>
                </View>
                <ChevronDownIcon
                  size={18}
                  color={pt.dangerTitle}
                  strokeWidth={isDangerOpen ? 2.5 : 2}
                />
              </Touchable>

              {isDangerOpen && (
                <View style={styles.dangerBody}>
                  <Text style={[styles.dangerSubtitle, { color: pt.textSecondary }]}>
                    {t('profile.dangerZoneSubtitle')}
                  </Text>
                  <View
                    style={[
                      styles.deleteRow,
                      {
                        backgroundColor: pt.cardBackground,
                        borderColor: pt.divider,
                      },
                    ]}
                  >
                    <View style={styles.deleteRowText}>
                      <Text style={[styles.deleteTitle, { color: pt.textPrimary }]}>
                        {t('profile.deleteAccount')}
                      </Text>
                      <Text style={[styles.deleteDesc, { color: pt.textSecondary }]}>
                        {t('profile.deleteAccountDesc', {
                          handle: nickname || profile?.nickname || 'usuario',
                        })}
                      </Text>
                    </View>
                    <Touchable
                      style={[
                        styles.deleteButton,
                        { backgroundColor: pt.dangerButtonBackground },
                      ]}
                      onPress={() => setActiveConfirm('deleteAccount')}
                      borderRadius={10}
                    >
                      <TrashIcon size={16} color={pt.white} />
                      <Text style={[styles.deleteButtonText, { color: pt.white }]}>
                        {t('profile.deleteAccount')}
                      </Text>
                    </Touchable>
                  </View>
                </View>
              )}
            </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      {/* Bottom submodules bar (account/app/subscription) */}
      <View
        style={[
          styles.submodulesBar,
          {
            height: submodulesBarHeight,
            paddingBottom: insets.bottom,
            backgroundColor: pt.submodulesBarBackground,
            borderTopColor: pt.submodulesBarBorder,
          },
        ]}
      >
        {profileTabs.map(tab => {
          const isActive = activeTab === tab.id;
          const { Icon } = tab;
          return (
            <Touchable
              key={tab.id}
              style={styles.submodulesBarItem}
              onPress={() => setActiveTab(tab.id)}
            >
              <Icon
                size={20}
                color={isActive ? pt.submodulesBarIconActive : pt.submodulesBarIconInactive}
              />
              <Text
                style={[
                  styles.submodulesBarLabel,
                  { color: isActive ? pt.submodulesBarTextActive : pt.submodulesBarTextInactive },
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </Touchable>
          );
        })}
      </View>

      <SubmodulesCoachMark
        viewId="profile"
        barHeight={submodulesBarHeight}
        items={profileTabs}
      />

      {/* ── Pickers ── */}
      <PickerModal
        visible={activePicker === 'gender'}
        title={t('profile.selectGender')}
        options={genderOptions}
        selected={gender}
        onSelect={setGender}
        onClose={() => setActivePicker(null)}
        colors={pt}
      />
      <PickerModal
        visible={activePicker === 'language'}
        title={t('profile.selectLanguage')}
        options={languageOptions}
        selected={language}
        onSelect={(val) => {
          setLanguage(val);
          savePickerField(val, currencyRef.current);
        }}
        onClose={() => setActivePicker(null)}
        colors={pt}
      />
      <PickerModal
        visible={activePicker === 'phoneCountry'}
        title={t('profile.countryCode')}
        options={phoneCountryOptions}
        selected={phoneCountry}
        onSelect={value => setPhoneCountry(value as CountryCode)}
        onClose={() => setActivePicker(null)}
        colors={pt}
      />
      <PickerModal
        visible={activePicker === 'currency'}
        title={t('profile.selectCurrency')}
        options={currencyOptions}
        selected={currency}
        onSelect={(val) => {
          setCurrency(val);
          savePickerField(languageRef.current, val);
        }}
        onClose={() => setActivePicker(null)}
        colors={pt}
      />

      {/* ── Confirm modals ── */}
      <ConfirmModal
        visible={activeConfirm === 'deleteAccount'}
        title={t('profile.deleteAccountConfirmTitle')}
        description={t('profile.deleteAccountConfirmDesc')}
        confirmLabel={t('profile.deleteAccountConfirm')}
        cancelLabel={t('common.cancel')}
        isDanger
        onConfirm={handleConfirmDeleteAccount}
        onCancel={() => setActiveConfirm(null)}
        colors={pt}
      />

      {/* Legal document viewer — full-screen over the Profile module */}
      {openLegalDoc && (
        <LegalDocumentView
          document={openLegalDoc === 'terms' ? TERMS_AND_CONDITIONS : PRIVACY_POLICY}
          headerTitle={
            openLegalDoc === 'terms' ? t('profile.termsTitle') : t('profile.privacyTitle')
          }
          onBack={closeLegalDoc}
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

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  disabled: { opacity: 0.6 },
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 24,
    gap: 16,
  },
  // Avatar
  avatarSection: {
    alignItems: 'center',
    gap: 10,
    paddingBottom: 8,
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 40,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  avatarOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarOverlayLoading: {
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  gemBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
  },
  gemBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  avatarHint: {
    fontSize: 12,
  },
  // Text inputs
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  atSign: {
    fontSize: 15,
    marginRight: 2,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    padding: 0,
  },
  phoneRow: {
    flexDirection: 'row',
    gap: 8,
  },
  phoneCode: {
    width: 104,
    gap: 4,
  },
  phoneNumber: {
    flex: 1,
    minWidth: 0,
  },
  textInputStandalone: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  // Subscription
  planRow: {
    gap: 8,
  },
  planBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  planBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  renewalText: {
    fontSize: 12,
  },
  subscriptionButtons: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  subscriptionBtn: {
    flex: 1,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    minWidth: 120,
  },
  subscriptionBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  // Legal
  sectionDescription: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: -8,
  },
  legalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
  legalRowIcon: {
    padding: 8,
    borderRadius: 8,
  },
  legalRowLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  // Danger zone
  dangerCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  dangerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 18,
  },
  dangerHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  dangerTitle: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  dangerBody: {
    paddingHorizontal: 18,
    paddingBottom: 18,
    gap: 12,
  },
  dangerSubtitle: {
    fontSize: 12,
  },
  deleteRow: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 12,
  },
  deleteRowText: {
    gap: 4,
  },
  deleteTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  deleteDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  deleteButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  // Toast
  toast: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 6,
  },
  toastText: {
    fontSize: 13,
    fontWeight: '600',
  },
  // Theme section
  themeDescription: {
    fontSize: 12,
    marginBottom: 12,
    lineHeight: 16,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  themeCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  themeSwatchRow: {
    flexDirection: 'row',
  },
  themeSwatchDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  themeSwatchDotOverlap: {
    marginLeft: -8,
  },
  themeCardLabel: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  // Bottom submodules bar (account/app/subscription)
  submodulesBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'stretch',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
  },
  submodulesBarItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingTop: 8,
  },
  submodulesBarLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
});

export default Profile;
