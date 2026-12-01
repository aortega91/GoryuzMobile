import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import { useDispatch } from 'react-redux';

import Touchable from '@components/Touchable';
import useCircleTheme from '@hooks/useCircleTheme';
import { CheckIcon, CopyIcon, Link2Icon, Share2Icon } from '@assets/icons';
import { AppDispatch } from '@utilities/store';
import { logError } from '@utilities/crashlytics';

import { updateAmbassadorSelf } from '../api/circleApi';
import { loadCircle } from '../circleSlice';
import { AmbassadorSelf, EditableField } from '../types';
import { Section, Tile, circleStyles, useCircleFormat } from './CirclePieces';
import ContractCard from './ContractCard';

/** Fields the ambassador may fill in themself while they are empty. */
const EDITABLE_FIELDS: {
  key: EditableField;
  labelKey: string;
  placeholder: string;
  keyboardType: 'default' | 'phone-pad';
}[] = [
  { key: 'instagram', labelKey: 'circle.fieldInstagram', placeholder: '@usuario', keyboardType: 'default' },
  { key: 'tiktok', labelKey: 'circle.fieldTiktok', placeholder: '@usuario', keyboardType: 'default' },
  { key: 'phone', labelKey: 'circle.fieldPhone', placeholder: '+52 …', keyboardType: 'phone-pad' },
];

const COPIED_MS = 2000;

interface Props {
  data: AmbassadorSelf;
}

/** Código — zena `CodeTab`: code + link card, contract, stats and "Tus datos". */
function CodeTab({ data }: Props) {
  const { t, date } = useCircleFormat();
  const c = useCircleTheme().circle;
  const dispatch = useDispatch<AppDispatch>();

  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [draft, setDraft] = useState<Partial<Record<EditableField, string>>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
  }, []);

  const missing = EDITABLE_FIELDS.filter(field => !data[field.key]);
  const filled = EDITABLE_FIELDS.filter(field => data[field.key]);
  const dirty = missing.some(field => draft[field.key]?.trim());

  const copy = (what: 'code' | 'link') => {
    Clipboard.setString(what === 'code' ? data.code : data.link);
    setCopied(what);
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(null), COPIED_MS);
  };

  const share = async () => {
    try {
      await Share.share({ message: t('circle.shareText', { code: data.code, link: data.link }) });
    } catch (err) {
      logError(err, 'Circle.share');
    }
  };

  const save = async () => {
    if (!dirty || saving) return;
    setSaving(true);
    setError(null);
    try {
      const fields = Object.fromEntries(
        missing
          .map(field => [field.key, draft[field.key]?.trim()] as const)
          .filter(([, value]) => value),
      ) as Partial<Record<EditableField, string>>;
      await updateAmbassadorSelf(fields);
      setDraft({});
      await dispatch(loadCircle());
    } catch {
      setError(t('circle.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.stack}>
      {/* Code and link, compact: it's the first thing seen on a phone. */}
      <View style={[styles.codeCard, { backgroundColor: c.codeCardBackground }]}>
        <View style={styles.codeRow}>
          <View style={styles.codeTexts}>
            <Text style={[styles.codeLabel, { color: c.codeCardTextSoft }]}>{t('circle.yourCode')}</Text>
            <Text testID="circle.code" style={[styles.code, { color: c.codeCardText }]} numberOfLines={1}>
              {data.code}
            </Text>
          </View>
          <Touchable
            testID="circle.copyCode"
            onPress={() => copy('code')}
            borderRadius={20}
            style={[styles.copyBtn, { backgroundColor: c.codeCardButton }]}
          >
            {copied === 'code' ? (
              <CheckIcon size={14} color={c.codeCardText} />
            ) : (
              <CopyIcon size={14} color={c.codeCardText} />
            )}
            <Text style={[styles.copyText, { color: c.codeCardText }]}>
              {copied === 'code' ? t('circle.copied') : t('circle.copy')}
            </Text>
          </Touchable>
        </View>
        <View style={[styles.linkRow, { backgroundColor: c.codeCardLinkRow }]}>
          <Link2Icon size={15} color={c.codeCardTextSoft} />
          <Text style={[styles.linkText, { color: c.codeCardText }]} numberOfLines={1}>
            {data.link.replace(/^https?:\/\//, '')}
          </Text>
          <Touchable
            testID="circle.copyLink"
            onPress={() => copy('link')}
            borderRadius={18}
            accessibilityLabel={t('circle.copy')}
            style={styles.linkBtn}
          >
            {copied === 'link' ? (
              <CheckIcon size={16} color={c.codeCardText} />
            ) : (
              <CopyIcon size={16} color={c.codeCardText} />
            )}
          </Touchable>
          <Touchable
            testID="circle.share"
            onPress={share}
            borderRadius={18}
            accessibilityLabel={t('circle.share')}
            style={[styles.linkBtn, { backgroundColor: c.codeCardShareBackground }]}
          >
            <Share2Icon size={16} color={c.codeCardShareIcon} />
          </Touchable>
        </View>
      </View>

      <ContractCard data={data} />

      <Section title={data.name}>
        <Text style={[styles.joined, { color: c.textSecondary }]}>
          {t('circle.joined', { date: date(data.joinedAt) })}
        </Text>
        <View style={circleStyles.tileGrid}>
          <Tile testID="circle.stat.visits" style={circleStyles.tileHalf} label={t('circle.visits')} value={data.totals.visits} />
          <Tile
            style={circleStyles.tileHalf}
            label={t('circle.registrations')}
            value={data.totals.registrations}
          />
          <Tile
            style={circleStyles.tileHalf}
            label={t('circle.subscribersTotal')}
            value={data.totals.subscribers}
          />
          <Tile
            style={circleStyles.tileHalf}
            label={t('circle.activeSubscribers')}
            value={data.totals.activeSubscribers}
          />
        </View>
      </Section>

      <Section title={t('circle.yourData')}>
        {filled.map((field, index) => (
          <View
            key={field.key}
            style={[
              styles.dataRow,
              index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.divider },
            ]}
          >
            <Text style={[styles.dataLabel, { color: c.textSecondary }]}>{t(field.labelKey)}</Text>
            <Text style={[styles.dataValue, { color: c.textPrimary }]} numberOfLines={1}>
              {field.key === 'phone' ? data[field.key] : `@${data[field.key]}`}
            </Text>
          </View>
        ))}

        {missing.length > 0 && (
          <View style={filled.length > 0 ? styles.missingSpaced : undefined}>
            <Text style={[styles.completeHint, { color: c.textSecondary }]}>
              {t('circle.completeData')}
            </Text>
            <View style={styles.fields}>
              {missing.map(field => (
                <View key={field.key}>
                  <Text style={[styles.fieldLabel, { color: c.inputLabel }]}>{t(field.labelKey)}</Text>
                  <TextInput
                    testID={`circle.field.${field.key}`}
                    value={draft[field.key] ?? ''}
                    onChangeText={value => setDraft(prev => ({ ...prev, [field.key]: value }))}
                    editable={!saving}
                    placeholder={field.placeholder}
                    placeholderTextColor={c.inputPlaceholder}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType={field.keyboardType}
                    style={[
                      styles.input,
                      { backgroundColor: c.inputBackground, borderColor: c.inputBorder, color: c.inputText },
                      saving && circleStyles.disabled,
                    ]}
                  />
                </View>
              ))}
            </View>
            {!!error && <Text style={[styles.error, { color: c.danger.text }]}>{error}</Text>}
            <Touchable
              testID="circle.saveData"
              onPress={save}
              disabled={!dirty || saving}
              borderRadius={16}
              style={[
                styles.saveBtn,
                { backgroundColor: c.buttonPrimary },
                (!dirty || saving) && styles.saveDisabled,
              ]}
            >
              {saving && <ActivityIndicator size="small" color={c.buttonPrimaryText} />}
              <Text style={[styles.saveText, { color: c.buttonPrimaryText }]}>{t('circle.saveData')}</Text>
            </Touchable>
          </View>
        )}
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  // Code card — `rounded-3xl p-4`
  codeCard: { borderRadius: 24, padding: 16 },
  codeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  codeTexts: { flexShrink: 1, minWidth: 0 },
  codeLabel: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8 },
  code: { fontSize: 24, lineHeight: 30, fontWeight: '900', letterSpacing: 1.2 },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  copyText: { fontSize: 12, fontWeight: '700' },
  linkRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 16,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 4,
  },
  linkText: { flex: 1, fontSize: 14, marginLeft: 4 },
  linkBtn: { padding: 8, borderRadius: 18 },
  joined: { fontSize: 14, lineHeight: 20, marginTop: -8, marginBottom: 12 },
  // Tus datos
  dataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
  },
  dataLabel: { fontSize: 14 },
  dataValue: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  missingSpaced: { marginTop: 16 },
  completeHint: { fontSize: 12, lineHeight: 16, marginBottom: 12 },
  fields: { gap: 12 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  error: { fontSize: 12, marginTop: 8 },
  saveBtn: {
    marginTop: 16,
    paddingVertical: 12,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveDisabled: { opacity: 0.5 },
  saveText: { fontSize: 14, fontWeight: '700' },
});

export default CodeTab;
