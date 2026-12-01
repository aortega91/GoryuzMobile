import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useDispatch } from 'react-redux';

import AuthedImage from '@components/AuthedImage';
import Touchable from '@components/Touchable';
import useCircleTheme from '@hooks/useCircleTheme';
import { API_BASE_URL } from '@api/client';
import { CheckIcon, DownloadIcon, FileSignatureIcon } from '@assets/icons';
import { AppDispatch } from '@utilities/store';

import { contractFilePath } from '../api/circleApi';
import { loadCircle } from '../circleSlice';
import { AmbassadorContract, AmbassadorSelf, ContractFileKind } from '../types';
import { useCircleFormat } from './CirclePieces';
import ContractViewerSheet from './ContractViewerSheet';
import SignContractSheet from './SignContractSheet';

const fileUrl = (id: string, kind: ContractFileKind) => `${API_BASE_URL}${contractFilePath(id, kind)}`;

/**
 * zena `ContractCard` on the Código tab. The contract has to be opened and
 * read first; only then it can be signed. Without signing there are no
 * payouts, and it says so right here.
 */
function ContractCard({ data }: { data: AmbassadorSelf }) {
  const { t, locale } = useCircleFormat();
  const c = useCircleTheme().circle;
  const dispatch = useDispatch<AppDispatch>();
  const [signing, setSigning] = useState(false);
  const [openedNow, setOpenedNow] = useState(false);
  const [viewing, setViewing] = useState<AmbassadorContract | null>(null);

  const longDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  const current = data.contracts.find(contract => contract.status !== 'superseded');
  const previous = data.contracts.filter(contract => contract.status === 'superseded' && contract.signedAt);

  const header = (badge?: React.ReactNode) => (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <FileSignatureIcon size={18} color={c.accent} />
        <Text style={[styles.title, { color: c.textPrimary }]}>{t('circle.contract')}</Text>
      </View>
      {badge}
    </View>
  );

  const box = [styles.box, { backgroundColor: c.sectionBackground, borderColor: c.sectionBorder }];

  if (!current) {
    return (
      <View style={box}>
        {header()}
        <Text testID="contract.none" style={[styles.text, { color: c.textSecondary }]}>{t('circle.contractNone')}</Text>
      </View>
    );
  }

  const downloaded = !!current.downloadedAt || openedNow;
  const signed = current.status === 'signed';
  const tone = signed ? c.success : c.warning;

  return (
    <View style={box}>
      {header(
        <View testID={signed ? 'contract.status.signed' : 'contract.status.pending'} style={[styles.badge, { backgroundColor: tone.background }]}>
          <Text style={[styles.badgeText, { color: tone.text }]}>
            {signed ? t('circle.contractSigned') : t('circle.contractPending')}
          </Text>
        </View>,
      )}

      {signed ? (
        <>
          <Text style={[styles.text, { color: c.textSecondary }]}>
            {t('circle.contractSignedOn', { date: longDate(current.signedAt), name: current.signerName ?? '' })}
          </Text>
          <View style={styles.signedRow}>
            <AuthedImage
              data={fileUrl(current.id, 'selfie')}
              style={[styles.selfie, { backgroundColor: c.imagePlaceholder }]}
              resizeMode="cover"
              placeholderColor={c.imagePlaceholder}
            />
            <AuthedImage
              data={fileUrl(current.id, 'signature')}
              style={[styles.signature, { backgroundColor: c.signaturePadBackground, borderColor: c.sectionBorder }]}
              resizeMode="contain"
              placeholderColor={c.signaturePadBackground}
            />
          </View>
        </>
      ) : (
        <Text style={[styles.text, { color: c.warning.text }]}>{t('circle.contractNeeded')}</Text>
      )}

      <View style={styles.actions}>
        <Touchable
          testID="contract.open"
          onPress={() => setViewing(current)}
          borderRadius={16}
          style={[styles.outlineBtn, { borderColor: c.inputBorder }]}
        >
          <DownloadIcon size={16} color={c.textPrimary} />
          <Text style={[styles.btnText, { color: c.textPrimary }]}>
            {signed ? t('circle.contractView') : t('circle.contractDownload')}
          </Text>
        </Touchable>
        {!signed && (
          <>
            <Touchable
              testID="contract.sign"
              onPress={() => setSigning(true)}
              disabled={!downloaded}
              borderRadius={16}
              style={[styles.primaryBtn, { backgroundColor: c.buttonPrimary }, !downloaded && styles.btnDisabled]}
            >
              <FileSignatureIcon size={16} color={c.buttonPrimaryText} />
              <Text style={[styles.btnText, { color: c.buttonPrimaryText }]}>{t('circle.contractSign')}</Text>
            </Touchable>
            {!downloaded && (
              <Text style={[styles.firstHint, { color: c.textSecondary }]}>{t('circle.contractDownloadFirst')}</Text>
            )}
          </>
        )}
      </View>

      {previous.length > 0 && (
        <View style={[styles.previous, { borderTopColor: c.divider }]}>
          {previous.map(contract => (
            <View key={contract.id} style={styles.previousRow}>
              <View style={styles.previousLeft}>
                <CheckIcon size={12} color={c.success.text} />
                <Text style={[styles.previousText, { color: c.textSecondary }]}>
                  {t('circle.contractPrevious', { version: contract.version, date: longDate(contract.signedAt) })}
                </Text>
              </View>
              <Touchable onPress={() => setViewing(contract)} borderRadius={8} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={[styles.previousLink, { color: c.accentSoftText }]}>{t('circle.contractView')}</Text>
              </Touchable>
            </View>
          ))}
        </View>
      )}

      {viewing && (
        <ContractViewerSheet
          contractId={viewing.id}
          title={`${t('circle.contract')} v${viewing.version}`}
          onLoaded={() => {
            if (viewing.id === current.id && !current.downloadedAt) {
              // The server stamped the download while serving the PDF.
              setOpenedNow(true);
              dispatch(loadCircle());
            }
          }}
          onClose={() => setViewing(null)}
        />
      )}
      {signing && (
        <SignContractSheet contract={current} defaultName={data.name} onClose={() => setSigning(false)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 24, borderWidth: 1, padding: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 16, fontWeight: '700' },
  badge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  text: { fontSize: 14, lineHeight: 20, marginTop: 8 },
  signedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  selfie: { width: 56, height: 56, borderRadius: 28 },
  signature: { height: 56, flex: 1, borderRadius: 12, borderWidth: 1 },
  actions: { marginTop: 16, gap: 8 },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 16,
  },
  btnDisabled: { opacity: 0.5 },
  btnText: { fontSize: 14, fontWeight: '700' },
  firstHint: { fontSize: 12, textAlign: 'center' },
  previous: { marginTop: 16, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, gap: 6 },
  previousRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  previousLeft: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  previousText: { fontSize: 12, flexShrink: 1 },
  previousLink: { fontSize: 12, fontWeight: '600' },
});

export default ContractCard;
