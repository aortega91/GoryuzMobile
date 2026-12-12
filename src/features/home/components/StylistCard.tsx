import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import Touchable from '@components/Touchable';
import useHomeTheme from '@hooks/useHomeTheme';
import { LockIcon, SendIcon, SparklesIcon } from '@assets/icons';

interface Props {
  /** Opens the stylist chat with this first message (may be empty). */
  onAsk: (draft: string) => void;
  /** Visionary mode: opens the chat, or the upgrade modal when locked. */
  onVisionary: () => void;
  visionaryLocked: boolean;
}

const HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };

const OCCASION_KEYS = ['home.stylistChipDinner', 'home.stylistChipTrip', 'home.stylistChipOffice'] as const;

/**
 * The stylist's question, the way a professional stylist would open: the
 * occasion first. Sending (or tapping an occasion) opens the stylist chat with
 * that text as the first message.
 */
function StylistCard({ onAsk, onVisionary, visionaryLocked }: Props) {
  const { t } = useTranslation();
  const h = useHomeTheme().home;
  const [draft, setDraft] = useState('');

  const send = () => {
    const text = draft.trim();
    setDraft('');
    onAsk(text);
  };

  return (
    <View style={[styles.card, { backgroundColor: h.stylistCardBackground }]}>
      <View style={styles.titleRow}>
        <View style={styles.titleIcon}>
          <SparklesIcon size={18} color={h.stylistAccent} />
        </View>
        <Text style={[styles.title, { color: h.stylistCardTitle }]}>{t('home.stylistQuestion')}</Text>
        <Touchable
          onPress={onVisionary}
          borderRadius={14}
          hitSlop={HIT_SLOP}
          style={[styles.visionary, { borderColor: h.stylistChipBorder }]}
          accessibilityLabel={t('home.visionaryMode')}
        >
          {visionaryLocked && <LockIcon size={11} color={h.stylistChipText} strokeWidth={2.6} />}
          <Text style={[styles.visionaryText, { color: h.stylistChipText }]}>{t('home.visionary')}</Text>
        </Touchable>
      </View>

      <View
        style={[styles.inputRow, { backgroundColor: h.stylistInputBackground, borderColor: h.stylistInputBorder }]}
      >
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={t('home.stylistPlaceholder')}
          placeholderTextColor={h.stylistPlaceholder}
          style={[styles.input, { color: h.stylistInputText }]}
          returnKeyType="send"
          onSubmitEditing={send}
          accessibilityLabel={t('home.stylistPlaceholder')}
        />
        <Touchable
          onPress={send}
          borderRadius={10}
          style={[styles.send, { backgroundColor: h.stylistSendBackground }]}
          accessibilityLabel={t('home.stylistSend')}
        >
          <SendIcon size={16} color={h.stylistSendIcon} />
        </Touchable>
      </View>

      <View style={styles.chips}>
        {OCCASION_KEYS.map(key => (
          <Touchable
            key={key}
            onPress={() => onAsk(t(key))}
            borderRadius={15}
            style={[styles.chip, { borderColor: h.stylistChipBorder }]}
          >
            <Text style={[styles.chipText, { color: h.stylistChipText }]}>{t(key)}</Text>
          </Touchable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    padding: 18,
    gap: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  titleIcon: {
    marginTop: 3,
  },
  title: {
    flex: 1,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '700',
  },
  visionary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  visionaryText: {
    fontSize: 11,
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    paddingLeft: 14,
    paddingRight: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  send: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 15,
    borderWidth: 1,
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 12,
  },
});

export default StylistCard;
