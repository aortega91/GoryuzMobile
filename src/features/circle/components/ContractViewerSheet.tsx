import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Pdf from 'react-native-pdf';
import ReactNativeBlobUtil from 'react-native-blob-util';

import BottomSheet from '@components/BottomSheet';
import useCircleTheme from '@hooks/useCircleTheme';
import { API_BASE_URL, resolveAuthHeaders } from '@api/client';
import { logError } from '@utilities/crashlytics';
import { FileSignatureIcon } from '@assets/icons';

import { contractFilePath } from '../api/circleApi';
import { useCircleFormat } from './CirclePieces';

interface Props {
  contractId: string;
  title: string;
  /** The PDF was served: the server has stamped `downloadedAt` by now */
  onLoaded: () => void;
  onClose: () => void;
}

const SHEET_RATIO = 0.92;
/** Title row + paddings above the PDF */
const HEADER_SPACE = 120;

/**
 * Shows a contract PDF inside the app (zena opens it in a new tab). The file
 * is fetched with the Bearer token into a temp file — that request is what
 * stamps `downloadedAt` on the server, so signing unlocks after it.
 */
function ContractViewerSheet({ contractId, title, onLoaded, onClose }: Props) {
  const { t } = useCircleFormat();
  const c = useCircleTheme().circle;
  const { height } = useWindowDimensions();
  const [path, setPath] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let downloaded: string | null = null;
    (async () => {
      try {
        const headers = await resolveAuthHeaders();
        const res = await ReactNativeBlobUtil.config({ fileCache: true, appendExt: 'pdf' }).fetch(
          'GET',
          `${API_BASE_URL}${contractFilePath(contractId, 'document')}`,
          headers,
        );
        downloaded = res.path();
        const { status } = res.info();
        if (status < 200 || status >= 300) throw new Error(`Contract download HTTP ${status}`);
        if (cancelled) return;
        setPath(downloaded);
        onLoaded();
      } catch (err) {
        logError(err, 'Circle.contractDownload');
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      // Temp copy only: the contract lives on the server.
      if (downloaded) ReactNativeBlobUtil.fs.unlink(downloaded).catch(() => undefined);
    };
    // onLoaded is a fresh closure each render; the download runs once per contract.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contractId]);

  const pdfHeight = height * SHEET_RATIO - HEADER_SPACE;

  return (
    <BottomSheet onClose={onClose} backgroundColor={c.modalBackground} maxHeightRatio={SHEET_RATIO}>
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <View style={[styles.titleIcon, { backgroundColor: c.accentSoftBackground }]}>
            <FileSignatureIcon size={20} color={c.accentSoftText} />
          </View>
          <Text style={[styles.title, { color: c.textPrimary }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
        <View style={[styles.viewer, { height: pdfHeight, backgroundColor: c.tileBackground }]}>
          {failed && (
            <Text testID="contract.error" style={[styles.message, { color: c.danger.text }]}>{t('circle.contractError')}</Text>
          )}
          {!failed && !path && <ActivityIndicator color={c.loader} />}
          {!failed && !!path && (
            <View testID="contract.pdf" style={styles.pdfWrap}>
            <Pdf
              source={{ uri: `file://${path}` }}
              style={styles.pdf}
              trustAllCerts={false}
              onError={err => {
                logError(err instanceof Error ? err : new Error(String(err)), 'Circle.contractRender');
                setFailed(true);
              }}
            />
            </View>
          )}
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12, paddingHorizontal: 8 },
  titleIcon: { padding: 8, borderRadius: 12 },
  title: { fontSize: 18, fontWeight: '700', flex: 1 },
  viewer: { borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  pdfWrap: { flex: 1, width: '100%' },
  pdf: { flex: 1, width: '100%' },
  message: { fontSize: 14, textAlign: 'center', paddingHorizontal: 24 },
});

export default ContractViewerSheet;
