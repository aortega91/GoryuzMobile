import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import Touchable from '@components/Touchable';
import useStylesTheme from '@hooks/useStylesTheme';

export interface ChoiceOption {
  id: string;
  label: string;
  /** Silhouette drawn above the label, in the tile's text colour. */
  renderIcon?: (color: string) => React.ReactNode;
}

interface Props {
  step: number;
  title: string;
  hint?: string;
  options: ChoiceOption[];
  value: string | null;
  onChange: (value: string | null) => void;
  /** Optional questions can be left unanswered — tapping the active chip clears it. */
  optional?: boolean;
  tone: string;
  disabled?: boolean;
  /** Tiles per row, as in zena (2–5). */
  columns?: number;
}

/**
 * One question of a beauty questionnaire — port of zena `beauty/BeautyChoice`:
 * a grid of tiles, with a silhouette over the label when the question has one
 * (face shape, eyes, hair…), because those are chosen by looking, not reading.
 */
function BeautyChoice({
  step, title, hint, options, value, onChange, optional, tone, disabled, columns = 4,
}: Props) {
  const { t } = useTranslation();
  const { styles: s } = useStylesTheme();
  const hasIcons = options.some(option => option.renderIcon);
  const tileWidth = { width: `${100 / columns}%` as const };

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <View style={[styles.stepBadge, { backgroundColor: tone }]}>
          <Text style={[styles.stepText, { color: s.toneOnColor }]}>{step}</Text>
        </View>
        <Text style={[styles.title, { color: s.modalTitle }]}>{title}</Text>
        {optional && (
          <Text style={[styles.optional, { color: s.choiceHint }]}>{t('styles.beautyOptional')}</Text>
        )}
      </View>
      {hint ? <Text style={[styles.hint, { color: s.choiceHint }]}>{hint}</Text> : null}
      <View style={styles.options}>
        {options.map(option => {
          const active = value === option.id;
          const color = active ? s.toneOnColor : s.choiceText;
          return (
            <View key={option.id} style={[styles.cell, tileWidth]}>
              <Touchable
                disabled={disabled}
                // Tapping again clears an optional answer: one given by mistake
                // could not be taken back otherwise.
                onPress={() => onChange(active && optional ? null : option.id)}
                borderRadius={16}
                accessibilityLabel={option.label}
                style={[
                  styles.tile,
                  active
                    ? { backgroundColor: tone, borderColor: tone }
                    : { backgroundColor: s.choiceBackground, borderColor: s.choiceBorder },
                  disabled && styles.disabled,
                ]}
              >
                {option.renderIcon?.(color)}
                <Text
                  style={[styles.tileText, hasIcons && styles.tileTextSmall, { color }]}
                  numberOfLines={2}
                >
                  {option.label}
                </Text>
              </Touchable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBadge: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 11, fontWeight: '800' },
  title: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
  optional: { fontSize: 11, fontWeight: '600' },
  hint: { fontSize: 12, lineHeight: 16 },
  options: {
    flexDirection: 'row', flexWrap: 'wrap', marginTop: 4, marginHorizontal: -4,
  },
  cell: { padding: 4 },
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: 16,
    borderWidth: 2,
  },
  tileText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  tileTextSmall: { fontSize: 10 },
  disabled: { opacity: 0.6 },
});

export default BeautyChoice;
