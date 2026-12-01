import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import useCircleTheme from '@hooks/useCircleTheme';
import { capitalize } from '@features/schedule/dates';
import { circleLocale, formatMoney } from '../circleRules';

/** zena `useFormat`: money, months and dates in the person's language. */
export function useCircleFormat() {
  const { t, i18n } = useTranslation();
  const locale = circleLocale(i18n.language);
  return {
    t,
    locale,
    money: (cents: number, currency = 'mxn') => formatMoney(cents, currency, locale),
    /** "noviembre de 2026" */
    month: (month: string) =>
      new Date(`${month}-15T12:00:00Z`).toLocaleDateString(locale, { month: 'long', year: 'numeric' }),
    /** Capitalised, for a month used as a label or a picker option */
    monthLabel: (month: string) =>
      capitalize(
        new Date(`${month}-15T12:00:00Z`).toLocaleDateString(locale, { month: 'long', year: 'numeric' }),
      ),
    date: (iso: string | null) =>
      iso
        ? new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
        : '—',
  };
}

/** zena `Section`: white `rounded-3xl p-5` card with an optional title row. */
export function Section({
  title,
  icon,
  action,
  children,
}: {
  title?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const c = useCircleTheme().circle;
  return (
    <View style={[styles.section, { backgroundColor: c.sectionBackground, borderColor: c.sectionBorder }]}>
      {(title || action) && (
        <View style={styles.sectionHeader}>
          {!!title && (
            <View style={styles.sectionTitleRow}>
              {icon}
              <Text style={[styles.sectionTitle, { color: c.textPrimary }]} numberOfLines={2}>
                {title}
              </Text>
            </View>
          )}
          {action}
        </View>
      )}
      {children}
    </View>
  );
}

/** zena `Tile`: gray-50 `rounded-2xl p-3` box, 11px label over a bold value. */
export function Tile({
  label,
  value,
  tone,
  style,
  testID,
}: {
  label: string;
  value: React.ReactNode;
  tone?: string;
  style?: object;
  testID?: string;
}) {
  const c = useCircleTheme().circle;
  return (
    <View testID={testID} style={[styles.tile, { backgroundColor: c.tileBackground }, style]}>
      <Text style={[styles.tileLabel, { color: c.textSecondary }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.tileValue, { color: tone ?? c.textPrimary }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export const circleStyles = StyleSheet.create({
  /** 2-column tile grid (`grid-cols-2 gap-2`) */
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tileHalf: { flexBasis: '48%', flexGrow: 1 },
  disabled: { opacity: 0.6 },
});

const styles = StyleSheet.create({
  section: { borderRadius: 24, borderWidth: 1, padding: 20 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  sectionTitle: { fontSize: 16, lineHeight: 22, fontWeight: '700', flexShrink: 1 },
  tile: { borderRadius: 16, padding: 12, minWidth: 0 },
  tileLabel: { fontSize: 11, lineHeight: 15 },
  tileValue: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
});
