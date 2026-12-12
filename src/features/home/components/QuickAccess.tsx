import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import Touchable from '@components/Touchable';
import useHomeTheme from '@hooks/useHomeTheme';
import { LockIcon } from '@assets/icons';

type IconComponent = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export interface QuickAccessItem {
  key: string;
  label: string;
  Icon: IconComponent;
  tint: string;
  ink: string;
  /** Shown with a lock: the press opens the upgrade modal instead. */
  locked: boolean;
  onPress: () => void;
}

/** Four round shortcuts to the app's pillars. Locked ones stay visible. */
function QuickAccess({ items }: { items: QuickAccessItem[] }) {
  const h = useHomeTheme().home;
  return (
    <View style={styles.row}>
      {items.map(({ key, label, Icon, tint, ink, locked, onPress }) => (
        <Touchable key={key} onPress={onPress} borderRadius={16} style={styles.item} accessibilityLabel={label}>
          <View style={[styles.circle, { backgroundColor: tint }]}>
            <Icon size={22} color={ink} />
            {locked && (
              <View
                style={[styles.lock, { backgroundColor: h.lockBadgeBackground, borderColor: h.lockBadgeRing }]}
              >
                <LockIcon size={11} color={h.lockBadgeIcon} strokeWidth={2.6} />
              </View>
            )}
          </View>
          <Text style={[styles.label, { color: h.quickLabel }]} numberOfLines={2}>
            {label}
          </Text>
        </Touchable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  circle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lock: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default QuickAccess;
