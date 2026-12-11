import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Platform,
  Linking,
} from 'react-native';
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
  UsersIcon,
  RefreshCwIcon,
  ShoppingBagIcon,
} from '@assets/icons';
import GoogleLogo from '@assets/GoogleLogo';
import { ORIGIN } from '@api/client';
import { setSession } from '@features/auth/sessionSlice';
import { syncUserSession } from '@features/auth/api/sessionApi';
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

const PILLARS: { Icon: PillarIcon; labelKey: string }[] = [
  { Icon: SparklesIcon, labelKey: 'auth.loginPillar1' },
  { Icon: UsersIcon, labelKey: 'auth.loginPillar2' },
  { Icon: RefreshCwIcon, labelKey: 'auth.loginPillar3' },
  { Icon: ShoppingBagIcon, labelKey: 'auth.loginPillar4' },
];

/** zena's legal pages, on the same origin as the API. */
function openLegal(path: 'terms' | 'privacy') {
  Linking.openURL(`${ORIGIN}/${path}`).catch(err =>
    logError(err instanceof Error ? err : new Error(String(err)), `Login.openLegal(${path})`),
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

function Login() {
  const theme = useTheme() as AuthTheme;
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch<AppDispatch>();
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorKey(null);
    setIsLoading(true);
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
      setIsLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setErrorKey(null);
    setIsLoading(true);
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
      setIsLoading(false);
    }
  };

  const a = theme.auth;

  return (
    <View style={[styles.container, { backgroundColor: a.background }]}>
      <StatusBar barStyle="light-content" backgroundColor={a.heroBackground} />

      {/* ── Brand panel: the drawer header, plus zena's hero line ── */}
      <View
        style={[
          styles.hero,
          { backgroundColor: a.heroBackground, borderColor: a.heroBorder, paddingTop: insets.top + 36 },
        ]}
      >
        {/* Watermark — the logo, large and faint, filling the panel on tall screens */}
        <View style={styles.watermark} pointerEvents="none">
          <GoryuzLogo size={320} color={a.heroTitle} />
        </View>

        <View>
          <View style={styles.logoRow}>
            <GoryuzLogo size={40} color={a.heroTitle} />
            <Text style={[styles.wordmark, { color: a.heroTitle }]}>GORYUZ</Text>
          </View>
          <Text style={[styles.tagline, { color: a.heroTagline }]}>ZENITH OF STYLE</Text>
        </View>

        <View>
          <Text style={[styles.headline, { color: a.heroTitle }]}>{t('auth.loginHeadline')}</Text>
          <Text style={[styles.lead, { color: a.heroBody }]}>{t('auth.loginLead')}</Text>
        </View>
      </View>

      <View style={[styles.body, { paddingBottom: insets.bottom + 24 }]}>
        {/* ── Feature tiles: Home's action cards ── */}
        <View style={styles.tiles}>
          {PILLARS.map(({ Icon, labelKey }) => (
            <View
              key={labelKey}
              style={[styles.tile, { backgroundColor: a.tileBackground, borderColor: a.tileBorder }]}
            >
              <View style={[styles.tileIcon, { backgroundColor: a.tileIconBackground }]}>
                <Icon size={20} color={a.tileIcon} strokeWidth={2} />
              </View>
              <Text style={[styles.tileLabel, { color: a.tileText }]} numberOfLines={2}>
                {t(labelKey)}
              </Text>
            </View>
          ))}
        </View>

        {/* ── Sign-in ── */}
        <View>
          {errorKey ? (
            <Text style={[styles.errorText, { color: a.errorText }]}>{t(errorKey)}</Text>
          ) : null}

          <Touchable
            style={[
              styles.googleButton,
              { backgroundColor: a.googleButtonBackground, borderColor: a.googleButtonBorder },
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
                buttonStyle={theme.dark ? AppleButton.Style.WHITE : AppleButton.Style.BLACK}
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
  // Brand panel — same logo row and tagline as the drawer header. It takes the
  // spare height, so the sign-in block stays anchored at the bottom on any screen.
  hero: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingBottom: 36,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    borderBottomWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  watermark: {
    position: 'absolute',
    right: -90,
    top: '32%',
    opacity: 0.06,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  wordmark: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 3,
  },
  tagline: {
    marginTop: 6,
    marginLeft: 2,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 4,
  },
  headline: {
    marginTop: 32,
    fontSize: 30,
    fontWeight: '800',
    lineHeight: 37,
  },
  lead: {
    marginTop: 12,
    fontSize: 15,
    lineHeight: 22,
  },
  body: {
    paddingHorizontal: 24,
    paddingTop: 24,
    gap: 28,
  },
  // Feature tiles — Home's action cards
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tile: {
    width: '47.5%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  tileIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 17,
  },
  errorText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 12,
    paddingHorizontal: 8,
  },
  // Google button — Google's neutral style with the official G
  googleButton: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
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
    marginTop: 16,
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
