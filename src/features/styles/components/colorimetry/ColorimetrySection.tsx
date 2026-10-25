import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import Touchable from '@components/Touchable';
import useStylesTheme from '@hooks/useStylesTheme';
import { ChevronDownIcon, PaletteIcon } from '@assets/icons';

type IconComponent = React.ComponentType<{ size?: number; color?: string }>;

interface Props {
  title: string;
  description: string;
  /** zena shows the saved season here (`profile.colorSeason`). */
  badge?: string | null;
  /** Free-form badge (the drapes' saved colour dots). */
  badgeNode?: React.ReactNode;
  Icon?: IconComponent;
  iconColor?: string;
  /** The palette opens by default; the drapes and garment tools start closed. */
  defaultOpen?: boolean;
  children: React.ReactNode;
}

/**
 * zena's CollapsibleSection for the three colour tools — independent and each
 * collapsible, so the whole index is visible at a glance and only the tool in
 * use is opened.
 */
function ColorimetrySection({
  title, description, badge, badgeNode, Icon = PaletteIcon, iconColor, defaultOpen = true, children,
}: Props) {
  const c = useStylesTheme().colorimetry;
  const [open, setOpen] = useState(defaultOpen);

  return (
    <View style={[styles.card, { backgroundColor: c.cardBackground, borderColor: c.cardBorder }]}>
      <Touchable onPress={() => setOpen(o => !o)} borderRadius={16} style={styles.head}>
        <Icon size={18} color={iconColor ?? c.welcomeIconColor} />
        <View style={styles.headText}>
          <Text style={[styles.title, { color: c.cardTitle }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.description, { color: c.cardHint }]} numberOfLines={1}>
            {description}
          </Text>
        </View>
        {badge ? (
          <View style={[styles.badge, { backgroundColor: c.badgeBackground }]}>
            <Text style={[styles.badgeText, { color: c.badgeText }]}>{badge}</Text>
          </View>
        ) : null}
        {badgeNode}
        <View style={open ? styles.chevronOpen : undefined}>
          <ChevronDownIcon size={18} color={c.cardChevron} />
        </View>
      </Touchable>
      {open && <View style={styles.body}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  headText: { flex: 1, minWidth: 0 },
  title: { fontSize: 14, fontWeight: '700' },
  description: { fontSize: 12 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  body: { paddingHorizontal: 16, paddingBottom: 16 },
});

export default ColorimetrySection;
