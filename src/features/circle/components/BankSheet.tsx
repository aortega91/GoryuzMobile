import React, { useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useDispatch } from 'react-redux';

import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import Touchable from '@components/Touchable';
import useCircleTheme from '@hooks/useCircleTheme';
import { CheckIcon, LandmarkIcon } from '@assets/icons';
import { AppDispatch } from '@utilities/store';

import { saveBankDetails, serverMessage } from '../api/circleApi';
import { loadCircle } from '../circleSlice';
import { bankFormState, formatClabe, normalizeClabe } from '../circleRules';
import { AmbassadorSelf } from '../types';
import { useCircleFormat } from './CirclePieces';

/**
 * zena `BankSheet`: bank details to receive payouts by SPEI (Mexico). The
 * CLABE is checked against its control digit while typing, and the bank is
 * read from its first three digits; it's asked by hand only when unknown.
 */
function BankSheet({ data, onClose }: { data: AmbassadorSelf; onClose: () => void }) {
  const { t } = useCircleFormat();
  const c = useCircleTheme().circle;
  const dispatch = useDispatch<AppDispatch>();
  const sheetRef = useRef<BottomSheetHandle>(null);

  const [holder, setHolder] = useState(data.bank.holder ?? data.name);
  const [clabe, setClabe] = useState(data.bank.clabe ?? '');
  const [bankName, setBankName] = useState(data.bank.bankName ?? '');
  const [rfc, setRfc] = useState(data.bank.rfc ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = bankFormState({ holder, clabe, bankName, rfc });

  const save = async () => {
    if (!form.ready || saving) return;
    setSaving(true);
    setError(null);
    try {
      await saveBankDetails({
        holder: holder.trim(),
        clabe: form.digits,
        bankName: form.detectedBank ?? bankName.trim(),
        rfc: rfc.trim() || undefined,
      });
      await dispatch(loadCircle());
      sheetRef.current?.close();
    } catch (err) {
      setError(serverMessage(err) || t('circle.saveError'));
      setSaving(false);
    }
  };

  const inputStyle = (invalid = false) => [
    styles.input,
    {
      backgroundColor: c.inputBackground,
      borderColor: invalid ? c.danger.text : c.inputBorder,
      color: c.inputText,
    },
    saving && styles.disabled,
  ];

  let clabeHint: React.ReactNode;
  if (form.clabeOk) {
    clabeHint = (
      <View style={styles.hintRow}>
        <CheckIcon size={12} color={c.success.text} />
        <Text style={[styles.hint, styles.hintInline, { color: c.success.text }]}>
          {form.detectedBank ?? t('circle.bankUnknown')}
        </Text>
      </View>
    );
  } else if (form.complete) {
    clabeHint = <Text style={[styles.hint, { color: c.danger.text }]}>{t('circle.bankClabeInvalid')}</Text>;
  } else {
    clabeHint = (
      <Text style={[styles.hint, { color: c.textSecondary }]}>
        {t('circle.bankClabeHint', { count: form.missingDigits })}
      </Text>
    );
  }

  return (
    <BottomSheet ref={sheetRef} onClose={onClose} backgroundColor={c.modalBackground} maxHeightRatio={0.92}>
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <View style={[styles.titleIcon, { backgroundColor: c.accentSoftBackground }]}>
            <LandmarkIcon size={20} color={c.accentSoftText} />
          </View>
          <Text style={[styles.title, { color: c.textPrimary }]}>{t('circle.bankTitle')}</Text>
        </View>
        <Text style={[styles.description, { color: c.textSecondary }]}>{t('circle.bankDescription')}</Text>

        <ScrollView
          style={styles.shrink}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.body}
        >
          <View>
            <Text style={[styles.label, { color: c.textPrimary }]}>{t('circle.bankHolder')}</Text>
            <TextInput
              testID="bank.holder"
              value={holder}
              onChangeText={setHolder}
              editable={!saving}
              autoComplete="name"
              style={inputStyle()}
            />
            <Text style={[styles.hint, { color: c.textSecondary }]}>{t('circle.bankHolderHint')}</Text>
          </View>

          <View>
            <Text style={[styles.label, { color: c.textPrimary }]}>{t('circle.bankClabe')}</Text>
            <TextInput
              testID="bank.clabe"
              value={formatClabe(form.digits)}
              onChangeText={value => setClabe(normalizeClabe(value).slice(0, 18))}
              editable={!saving}
              keyboardType="number-pad"
              autoComplete="off"
              autoCorrect={false}
              placeholder="000 000 00000000000 0"
              placeholderTextColor={c.inputPlaceholder}
              style={[inputStyle(form.complete && !form.clabeOk), styles.clabe]}
            />
            {clabeHint}
          </View>

          {form.clabeOk && !form.detectedBank && (
            <View>
              <Text style={[styles.label, { color: c.textPrimary }]}>{t('circle.bankName')}</Text>
              <TextInput
                testID="bank.bankName"
                value={bankName}
                onChangeText={setBankName}
                editable={!saving}
                style={inputStyle()}
              />
            </View>
          )}

          <View>
            <Text style={[styles.label, { color: c.textPrimary }]}>{t('circle.bankRfc')}</Text>
            <TextInput
              testID="bank.rfc"
              value={rfc}
              onChangeText={value => setRfc(value.toUpperCase())}
              editable={!saving}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={13}
              style={inputStyle(!form.rfcOk)}
            />
            <Text style={[styles.hint, { color: form.rfcOk ? c.textSecondary : c.danger.text }]}>
              {form.rfcOk ? t('circle.bankRfcHint') : t('circle.bankRfcInvalid')}
            </Text>
          </View>

          {!!error && <Text style={[styles.error, { color: c.danger.text }]}>{error}</Text>}
        </ScrollView>

        <Touchable
          testID="bank.save"
          onPress={save}
          disabled={!form.ready || saving}
          borderRadius={16}
          style={[
            styles.saveBtn,
            { backgroundColor: c.buttonPrimary },
            (!form.ready || saving) && styles.saveDisabled,
          ]}
        >
          {saving && <ActivityIndicator size="small" color={c.buttonPrimaryText} />}
          <Text style={[styles.saveText, { color: c.buttonPrimaryText }]}>{t('circle.bankSave')}</Text>
        </Touchable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingBottom: 12, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleIcon: { padding: 8, borderRadius: 12 },
  title: { fontSize: 20, fontWeight: '700', flex: 1 },
  description: { fontSize: 14, lineHeight: 20, marginTop: 8, marginBottom: 16 },
  body: { gap: 16, paddingBottom: 8 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  clabe: { letterSpacing: 1 },
  disabled: { opacity: 0.6 },
  hintRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  hint: { fontSize: 12, marginTop: 4 },
  hintInline: { marginTop: 0 },
  error: { fontSize: 14 },
  saveBtn: {
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveDisabled: { opacity: 0.5 },
  saveText: { fontSize: 14, fontWeight: '700' },
});

export default BankSheet;
