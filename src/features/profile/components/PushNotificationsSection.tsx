import React, { useCallback, useEffect, useState } from 'react';
import {
  AppState, Linking, StyleSheet, Switch, Text, View,
} from 'react-native';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';

import Touchable from '@components/Touchable';
import useProfileTheme from '@hooks/useProfileTheme';
import {
  checkNotificationPermission,
  NotificationPermissionStatus,
  requestNotificationPermission,
} from '@hooks/useNotificationPermission';
import { BellIcon } from '@assets/icons';
import { UserProfile } from '@features/home/api/profileApi';
import { updateProfileLocally } from '@features/home/profileSlice';
import { initPush } from '@utilities/push';
import { logError } from '@utilities/crashlytics';
import toast from '@utilities/toast';
import { AppDispatch } from '@utilities/store';
import { updateProfile } from '../api/profileUpdateApi';

interface Props {
  profile: UserProfile;
}

/**
 * Push preferences — port of zena `PushNotificationsSection`. The two switches
 * live on the profile and the notifications worker honours them at send time
 * for every device. The device part is the OS permission: zena asks the
 * browser, here the phone — and once it was blocked only system settings can
 * give it back.
 */
function PushNotificationsSection({ profile }: Props) {
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const pt = useProfileTheme().profile;
  const [permission, setPermission] = useState<NotificationPermissionStatus | null>(null);
  const [requesting, setRequesting] = useState(false);

  const refreshPermission = useCallback(async () => {
    setPermission(await checkNotificationPermission());
  }, []);

  // Coming back from system settings may have changed it.
  useEffect(() => {
    refreshPermission();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') refreshPermission();
    });
    return () => sub.remove();
  }, [refreshPermission]);

  const granted = permission === 'granted';
  const denied = permission === 'denied';
  // `null` until touched counts as on (zena: `!== false`).
  const allOn = profile.pushEnabled !== false;
  const messagesOn = profile.pushMessagesEnabled !== false;
  // Marketing consent: on by default (null or missing).
  const marketingOn = profile.pushMarketingEnabled !== false;

  const enable = async () => {
    if (denied) {
      Linking.openSettings();
      return;
    }
    setRequesting(true);
    try {
      if (await requestNotificationPermission()) {
        // Registers this device's token, which the first launch skipped.
        await initPush();
      }
    } finally {
      setRequesting(false);
      refreshPermission();
    }
  };

  const savePreference = async (patch: {
    pushEnabled?: boolean;
    pushMessagesEnabled?: boolean;
    pushMarketingEnabled?: boolean;
  }) => {
    const previous = {
      pushEnabled: profile.pushEnabled,
      pushMessagesEnabled: profile.pushMessagesEnabled,
      pushMarketingEnabled: profile.pushMarketingEnabled,
    };
    dispatch(updateProfileLocally(patch));
    try {
      dispatch(updateProfileLocally(await updateProfile(patch)));
      toast.success(t('profile.saved'));
    } catch (err) {
      dispatch(updateProfileLocally(previous));
      logError(err, 'profile:pushPreferences');
      toast.error(t('profile.errorUpdate'));
    }
  };

  const renderToggle = (
    label: string,
    value: boolean,
    disabled: boolean,
    onChange: (value: boolean) => void,
    description?: string,
  ) => (
    <View style={[styles.toggleRow, disabled && styles.disabled]}>
      <View style={styles.toggleText}>
        <Text style={[styles.toggleLabel, { color: pt.textPrimary }]}>{label}</Text>
        {description ? (
          <Text style={[styles.toggleDescription, { color: pt.textSecondary }]}>{description}</Text>
        ) : null}
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ false: pt.switchTrackOff, true: pt.switchTrackOn }}
        thumbColor={pt.switchThumb}
        ios_backgroundColor={pt.switchTrackOff}
        accessibilityLabel={label}
      />
    </View>
  );

  return (
    <View style={styles.wrap}>
      <Text style={[styles.description, { color: pt.textSecondary }]}>
        {t('profile.pushDescription')}
      </Text>

      {permission !== null && !granted && (
        <Touchable
          onPress={enable}
          disabled={requesting}
          borderRadius={10}
          style={[styles.enableBtn, { backgroundColor: pt.primary }, requesting && styles.disabled]}
        >
          <BellIcon size={16} color={pt.primaryText} />
          <Text style={[styles.enableText, { color: pt.primaryText }]}>
            {denied ? t('profile.pushOpenSettings') : t('profile.pushEnable')}
          </Text>
        </Touchable>
      )}

      {denied && (
        <Text style={[styles.warn, { backgroundColor: pt.pushWarnBackground, color: pt.pushWarnText }]}>
          {t('profile.pushPermissionDenied')}
        </Text>
      )}

      <View style={[styles.toggles, { borderTopColor: pt.divider }]}>
        {renderToggle(
          t('profile.pushAll'),
          allOn,
          !granted,
          value => savePreference({ pushEnabled: value }),
        )}
        <View style={[styles.separator, { backgroundColor: pt.divider }]} />
        {renderToggle(
          t('profile.pushMessages'),
          messagesOn,
          !granted || !allOn,
          value => savePreference({ pushMessagesEnabled: value }),
          t('profile.pushMessagesDescription'),
        )}
        <View style={[styles.separator, { backgroundColor: pt.divider }]} />
        {/* Marketing consent, not a technical setting: always editable, even
            with the permission denied or all notifications off. The server
            stops sending marketing pushes (kind "custom", marketing=true) when off. */}
        {renderToggle(
          t('profile.pushMarketing'),
          marketingOn,
          false,
          value => savePreference({ pushMarketingEnabled: value }),
          t('profile.pushMarketingDescription'),
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  description: { fontSize: 13, lineHeight: 18 },
  enableBtn: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10,
  },
  enableText: { fontSize: 14, fontWeight: '700' },
  warn: {
    fontSize: 12, lineHeight: 17, padding: 12, borderRadius: 10, overflow: 'hidden',
  },
  toggles: { borderTopWidth: StyleSheet.hairlineWidth },
  toggleRow: {
    flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12,
  },
  toggleText: { flex: 1 },
  toggleLabel: { fontSize: 14, fontWeight: '500' },
  toggleDescription: { fontSize: 12, marginTop: 2 },
  separator: { height: StyleSheet.hairlineWidth },
  disabled: { opacity: 0.5 },
});

export default PushNotificationsSection;
