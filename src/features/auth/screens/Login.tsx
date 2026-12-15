import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Platform,
  Linking,
  useWindowDimensions,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import auth from '@react-native-firebase/auth';
import {
  GoogleSignin,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import appleAuth, {
  AppleButton,
} from '@invertase/react-native-apple-authentication';

import Touchable from '@components/Touchable';
import useTheme from '@hooks/useTheme';
import GoryuzLogo from '@assets/GoryuzLogo';
import {
  SparklesIcon,
  ShirtIcon,
  RecycleIcon,
  CalendarDaysIcon,
} from '@assets/icons';
import GoogleLogo from '@assets/GoogleLogo';
import { ORIGIN } from '@api/client';
import { setSession } from '@features/auth/sessionSlice';
import { syncUserSession } from '@features/auth/api/sessionApi';
import { beginAccountSync } from '@utilities/accountGate';
import { AppDispatch } from '@utilities/store';
import { logError } from '@utilities/crashlytics';
import { AuthTheme } from '@features/auth/theme';

GoogleSignin.configure({
  webClientId:
    '718649973201-60v4sucjanl44grg77r9psqgjo2in5b4.apps.googleusercontent.com',
  offlineAccess: true,
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isCancellation(error: any): boolean {
  return (
    error?.code === statusCodes.SIGN_IN_CANCELLED ||
    error?.code === appleAuth.Error.CANCELED
  );
}

/**
 * Sends a failed login to Crashlytics, with the provider and the error code
 * (e.g. Google's DEVELOPER_ERROR, code 10, when the app's SHA-1 isn't
 * registered). The user backing out of the picker isn't a failure.
 */
function logLoginError(provider: 'google' | 'apple', error: any) {
  if (isCancellation(error)) {
    return;
  }
  logError(error, `login_${provider}${error?.code != null ? `:${error.code}` : ''}`);
}

function getErrorKey(error: any): string {
  if (isCancellation(error)) {
    return 'auth.loginErrorCancelled';
  }
  if (
    error.code === statusCodes.IN_PROGRESS ||
    error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE
  ) {
    return 'auth.loginErrorGeneric';
  }
  if (
    error.message?.includes('network') ||
    error.code === 'auth/network-request-failed'
  ) {
    return 'auth.loginErrorNetwork';
  }
  if (error.code === 'auth/account-exists-with-different-credential') {
    return 'auth.loginErrorAccountExists';
  }
  return 'auth.loginErrorGeneric';
}

/**
 * Creates or links the zena account (see sessionApi). If that fails, the
 * Firebase sign-in is undone too, so the app never sits signed in with no
 * account behind it; the error then shows on the login screen.
 */
async function syncOrSignOut(idToken: string) {
  try {
    await syncUserSession(idToken);
  } catch (err) {
    await auth().signOut().catch(() => {});
    throw err;
  }
}

// ─── Feature pillars ──────────────────────────────────────────────────────────

type PillarIcon = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/** The four things GORYUZ does, in the order the product team ranks them. */
const PILLARS: { Icon: PillarIcon; titleKey: string; descKey: string }[] = [
  { Icon: SparklesIcon, titleKey: 'auth.loginPillar1', descKey: 'auth.loginPillar1Desc' },
  { Icon: ShirtIcon, titleKey: 'auth.loginPillar2', descKey: 'auth.loginPillar2Desc' },
  { Icon: RecycleIcon, titleKey: 'auth.loginPillar3', descKey: 'auth.loginPillar3Desc' },
  { Icon: CalendarDaysIcon, titleKey: 'auth.loginPillar4', descKey: 'auth.loginPillar4Desc' },
];

const HERO_IMAGE = require('../../../assets/login-hero.jpg');

/** zena's legal pages, on the same origin as the API. */
function openLegal(path: 'terms' | 'privacy') {
  Linking.openURL(`${ORIGIN}/${path}`).catch(err =>
    logError(err instanceof Error ? err : new Error(String(err)), `Login.openLegal(${path})`),
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

function Login() {
  const a = (useTheme() as AuthTheme).auth;
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch<AppDispatch>();
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorKey(null);
    setIsLoading(true);
    // Firebase's sign-in fires the session listener before the zena account
    // exists; API calls wait until the sync below ends (accountGate.ts).
    const endAccountSync = beginAccountSync();
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      // Logging out only signs out of Firebase (drawer, Profile, expired
      // session in client.ts), so Google still remembers the last account and
      // signIn() would reuse it silently. Forgetting it here, the one place every
      // login goes through, always shows the account picker.
      await GoogleSignin.signOut().catch(() => {});
      const signInResult = await GoogleSignin.signIn();
      const idToken = signInResult.data?.idToken;
      if (!idToken) {
        throw new Error('No ID token returned from Google Sign-In');
      }
      const googleCredential = auth.GoogleAuthProvider.credential(idToken);
      const { user } = await auth().signInWithCredential(googleCredential);
      // Create or link the zena account before anything asks for /profile.
      await syncOrSignOut(await user.getIdToken());
      dispatch(
        setSession({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
        }),
      );
    } catch (error: any) {
      logLoginError('google', error);
      setErrorKey(getErrorKey(error));
    } finally {
      endAccountSync();
      setIsLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setErrorKey(null);
    setIsLoading(true);
    // Firebase's sign-in fires the session listener before the zena account
    // exists; API calls wait until the sync below ends (accountGate.ts).
    const endAccountSync = beginAccountSync();
    try {
      const appleAuthRequestResponse = await appleAuth.performRequest({
        requestedOperation: appleAuth.Operation.LOGIN,
        requestedScopes: [appleAuth.Scope.EMAIL, appleAuth.Scope.FULL_NAME],
      });
      const { identityToken, nonce, fullName } = appleAuthRequestResponse;
      if (!identityToken) {
        throw new Error('No identity token returned from Apple Sign-In');
      }
      const appleCredential = auth.AppleAuthProvider.credential(identityToken, nonce);
      const { user } = await auth().signInWithCredential(appleCredential);
      if (!user.displayName && (fullName?.givenName || fullName?.familyName)) {
        const displayName = [fullName.givenName, fullName.familyName]
          .filter(Boolean)
          .join(' ');
        await user.updateProfile({ displayName });
      }
      // Force-refresh: the token must carry the name set just above.
      await syncOrSignOut(await user.getIdToken(true));
      dispatch(
        setSession({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
        }),
      );
    } catch (error: any) {
      logLoginError('apple', error);
      setErrorKey(getErrorKey(error));
    } finally {
      endAccountSync();
      setIsLoading(false);
    }
  };

  const heroHeight = Math.round(windowHeight * 0.52);

  return (
    <View style={[styles.container, { backgroundColor: a.loginBackground }]}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* ── Hero photo, fading into the background ── */}
      <View style={[styles.hero, { height: heroHeight }]} pointerEvents="none">
        <Image source={HERO_IMAGE} style={styles.heroImage} resizeMode="cover" />
        <Svg style={styles.heroFade} width="100%" height="100%">
          <Defs>
            <LinearGradient id="heroFade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={a.loginBackground} stopOpacity="0" />
              <Stop offset="0.62" stopColor={a.loginBackground} stopOpacity="0.88" />
              <Stop offset="1" stopColor={a.loginBackground} stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroFade)" />
        </Svg>
      </View>

      {/* ── Brand pill ── */}
      <View
        style={[styles.brandPill, { top: insets.top + 16, backgroundColor: a.loginPillBackground }]}
      >
        <GoryuzLogo size={24} color={a.loginAccent} />
        <Text style={[styles.wordmark, { color: a.loginWordmark }]}>GORYUZ</Text>
      </View>

      <View style={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        {/* ── Headline: always two lines ── */}
        <View>
          <Text
            style={[styles.headline, { color: a.loginHeadline }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {t('auth.loginHeadlineLine1')}
          </Text>
          <Text
            style={[styles.headline, { color: a.loginAccent }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {t('auth.loginHeadlineLine2')}
          </Text>
        </View>

        {/* ── The four pillars ── */}
        <View style={styles.pillars}>
          {PILLARS.map(({ Icon, titleKey, descKey }) => (
            <View
              key={titleKey}
              style={[
                styles.pillar,
                { backgroundColor: a.loginPillarBackground, borderColor: a.loginPillarBorder },
              ]}
            >
              <View style={styles.pillarTitleRow}>
                <Icon size={18} color={a.loginAccent} strokeWidth={2} />
                <Text
                  style={[styles.pillarTitle, { color: a.loginPillarTitle }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {t(titleKey)}
                </Text>
              </View>
              <Text style={[styles.pillarDesc, { color: a.loginPillarText }]} numberOfLines={2}>
                {t(descKey)}
              </Text>
            </View>
          ))}
        </View>

        {/* ── Sign-in ── */}
        <View>
          {errorKey ? <Text style={[styles.errorText, { color: a.errorText }]}>{t(errorKey)}</Text> : null}

          <Touchable
            style={[
              styles.googleButton,
              { backgroundColor: a.googleButtonBackground },
              isLoading && styles.disabled,
            ]}
            onPress={handleGoogleSignIn}
            disabled={isLoading}
            borderRadius={14}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color={a.googleButtonText} />
            ) : (
              <>
                <GoogleLogo size={20} />
                <Text style={[styles.googleButtonLabel, { color: a.googleButtonText }]}>
                  {t('auth.loginButton')}
                </Text>
              </>
            )}
          </Touchable>

          {/* Apple sign-in button (iOS only, per App Store requirements) */}
          {Platform.OS === 'ios' && appleAuth.isSupported ? (
            <View pointerEvents={isLoading ? 'none' : 'auto'} style={isLoading && styles.disabled}>
              <AppleButton
                buttonStyle={AppleButton.Style.WHITE}
                buttonType={AppleButton.Type.SIGN_IN}
                style={styles.appleButton}
                cornerRadius={14}
                onPress={handleAppleSignIn}
              />
            </View>
          ) : null}

          <Text style={[styles.finePrint, { color: a.finePrint }]}>
            {t('auth.loginTermsPrefix')}{' '}
            <Text style={[styles.link, { color: a.link }]} onPress={() => openLegal('terms')}>
              {t('auth.loginTermsLink')}
            </Text>
            {' '}{t('auth.loginTermsAnd')}{' '}
            <Text style={[styles.link, { color: a.link }]} onPress={() => openLegal('privacy')}>
              {t('auth.loginPrivacyLink')}
            </Text>
            .
          </Text>
        </View>
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  hero: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  // The bottom half of the photo melts into the background behind the copy.
  heroFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '50%',
  },
  brandPill: {
    position: 'absolute',
    left: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: 999,
  },
  wordmark: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 3,
  },
  content: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 24,
    gap: 22,
  },
  headline: {
    fontSize: 30,
    fontWeight: '800',
    lineHeight: 36,
    letterSpacing: -0.3,
  },
  pillars: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  pillar: {
    flexBasis: '46%',
    flexGrow: 1,
    gap: 6,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  pillarTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pillarTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
  },
  pillarDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  errorText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 12,
    paddingHorizontal: 8,
  },
  // Google button — Google's neutral (white) style with the official G
  googleButton: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    borderRadius: 14,
  },
  googleButtonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  appleButton: {
    height: 54,
    marginTop: 12,
  },
  disabled: {
    opacity: 0.6,
  },
  finePrint: {
    marginTop: 14,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  link: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});

export default Login;
