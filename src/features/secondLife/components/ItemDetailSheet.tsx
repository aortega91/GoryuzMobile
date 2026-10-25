import React, { useRef, useState } from 'react';
import {
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import AuthedImage from '@components/AuthedImage';
import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import Touchable from '@components/Touchable';
import useSecondLifeTheme from '@hooks/useSecondLifeTheme';
import {
  CheckIcon,
  CircleCheckIcon,
  CloseIcon,
  DollarSignIcon,
  GiftIcon,
  InfoIcon,
  PackageIcon,
  PencilIcon,
  PlusIcon,
  RepeatIcon,
  ShirtIcon,
} from '@assets/icons';
import { SecondLifeItem, SecondLifeStatus } from '../types';

export type ActiveStatus = 'sale' | 'gift' | 'trade';

type IconComponent = React.ComponentType<{ size?: number; color?: string }>;

const FINALIZED: SecondLifeStatus[] = ['sold', 'gifted', 'traded'];

const STATUS_KEYS: Record<SecondLifeStatus, string> = {
  sale: 'secondLife.statusSale',
  gift: 'secondLife.statusGift',
  trade: 'secondLife.statusTrade',
  sold: 'secondLife.statusSold',
  gifted: 'secondLife.statusGifted',
  traded: 'secondLife.statusTraded',
};

/** The main button: "mark as …" while listed, the outcome once it is done. */
const FINAL_ACTION: Record<SecondLifeStatus, { key: string; Icon: IconComponent }> = {
  sale: { key: 'secondLife.markSold', Icon: DollarSignIcon },
  gift: { key: 'secondLife.markGifted', Icon: GiftIcon },
  trade: { key: 'secondLife.markTraded', Icon: RepeatIcon },
  sold: { key: 'secondLife.statusSold', Icon: CircleCheckIcon },
  gifted: { key: 'secondLife.statusGifted', Icon: CircleCheckIcon },
  traded: { key: 'secondLife.statusTraded', Icon: CircleCheckIcon },
};

interface Props {
  item: SecondLifeItem;
  onClose: () => void;
  onUpdateStatus: (status: ActiveStatus) => void;
  onSavePrice: (price: string) => void;
  onSaveComment: (comment: string) => void;
  onReturnToCloset: () => void;
  onFinalize: () => void;
}

/**
 * A showcase item — port of zena `SecondLifeItemDetailModal`: change what the
 * listing is (sell / trade / gift), its price and condition comment, see its
 * history, and the two actions pinned at the bottom so they are always in
 * view: take it out of the showcase, or mark it done.
 */
function ItemDetailSheet({
  item, onClose, onUpdateStatus, onSavePrice, onSaveComment, onReturnToCloset, onFinalize,
}: Props) {
  const sheetRef = useRef<BottomSheetHandle>(null);
  const sl = useSecondLifeTheme().secondLife;
  const { t, i18n } = useTranslation();

  const [isEditingPrice, setIsEditingPrice] = useState(false);
  const [newPrice, setNewPrice] = useState(item.price ? item.price.replace(/[^0-9.]/g, '') : '');
  const [isEditingComment, setIsEditingComment] = useState(false);
  const [newComment, setNewComment] = useState(item.conditionDescription ?? '');

  const isFinalized = FINALIZED.includes(item.status);
  const finalAction = FINAL_ACTION[item.status];
  const locale = i18n.language === 'es' ? 'es-ES' : i18n.language === 'pt' ? 'pt-BR' : 'en-US';

  const statusOptions: {
    id: ActiveStatus; label: string; Icon: IconComponent; bg: string; border: string; text: string;
  }[] = [
    {
      id: 'sale', label: t('secondLife.optionSell'), Icon: DollarSignIcon, bg: sl.optionSaleBackground, border: sl.optionSaleBorder, text: sl.optionSaleText,
    },
    {
      id: 'trade', label: t('secondLife.optionTrade'), Icon: RepeatIcon, bg: sl.optionTradeBackground, border: sl.optionTradeBorder, text: sl.optionTradeText,
    },
    {
      id: 'gift', label: t('secondLife.optionGift'), Icon: GiftIcon, bg: sl.optionGiftBackground, border: sl.optionGiftBorder, text: sl.optionGiftText,
    },
  ];

  const changeStatus = (status: ActiveStatus) => {
    if (status === item.status) return;
    onUpdateStatus(status);
    // Switching to sale without a price opens the editor so it isn't left blank.
    if (status === 'sale' && !item.price) setIsEditingPrice(true);
  };

  const savePrice = () => {
    if (newPrice.trim()) onSavePrice(newPrice.trim());
    setIsEditingPrice(false);
  };

  const saveComment = () => {
    onSaveComment(newComment);
    setIsEditingComment(false);
  };

  const startEditingComment = () => {
    setNewComment(item.conditionDescription ?? '');
    setIsEditingComment(true);
  };

  const renderEditor = (
    label: React.ReactNode,
    input: React.ReactNode,
    onSave: () => void,
    onCancel: () => void,
  ) => (
    <View style={[styles.editor, { backgroundColor: sl.editorBackground }]}>
      {label}
      {input}
      <View style={styles.editorRow}>
        <Touchable onPress={onSave} borderRadius={12} style={[styles.editorSave, { backgroundColor: sl.buttonPrimary }]}>
          <CheckIcon size={16} color={sl.buttonPrimaryText} />
          <Text style={[styles.editorSaveText, { color: sl.buttonPrimaryText }]}>{t('secondLife.save')}</Text>
        </Touchable>
        <Touchable
          onPress={onCancel}
          borderRadius={12}
          accessibilityLabel={t('common.cancel')}
          style={[styles.editorCancel, { backgroundColor: sl.priceEditBackground }]}
        >
          <CloseIcon size={18} color={sl.priceEditIcon} />
        </Touchable>
      </View>
    </View>
  );

  return (
    <BottomSheet ref={sheetRef} onClose={onClose} backgroundColor={sl.modalBackground}>
      <View style={styles.header}>
        <View style={[styles.headerIcon, { backgroundColor: sl.detailIconBackground }]}>
          <PackageIcon size={20} color={sl.detailIcon} />
        </View>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: sl.modalTitle }]} numberOfLines={2}>{item.name}</Text>
          <Text style={[styles.label, { color: sl.detailLabel }]}>
            {t('secondLife.statusLabel')}: {t(STATUS_KEYS[item.status])}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.imageBox, { borderColor: sl.modalBorder, backgroundColor: sl.emptyIcon }]}>
          {item.imageData ? (
            <AuthedImage data={item.imageData} style={styles.image} resizeMode="cover" />
          ) : (
            <ShirtIcon size={48} color={sl.cardMeta} />
          )}
          {item.status === 'sale' && !isEditingPrice && (
            <View style={[styles.priceOverlay, { backgroundColor: sl.priceOverlayBackground }]}>
              <Text style={[styles.priceText, { color: sl.priceOverlayText }]}>
                {item.price ? `$${item.price}` : t('secondLife.noPrice')}
              </Text>
              <Touchable
                onPress={() => setIsEditingPrice(true)}
                borderRadius={8}
                accessibilityLabel={t('secondLife.newPrice')}
                style={[styles.priceEdit, { backgroundColor: sl.priceEditBackground }]}
              >
                <PencilIcon size={14} color={sl.priceEditIcon} />
              </Touchable>
            </View>
          )}
        </View>

        {isEditingPrice && renderEditor(
          <Text style={[styles.label, { color: sl.detailLabel }]}>{t('secondLife.newPrice')}</Text>,
          <TextInput
            value={newPrice}
            onChangeText={setNewPrice}
            keyboardType="decimal-pad"
            autoFocus
            placeholder={t('secondLife.pricePlaceholder')}
            placeholderTextColor={sl.inputPlaceholder}
            style={[styles.input, { backgroundColor: sl.inputBackground, color: sl.inputText }]}
          />,
          savePrice,
          () => setIsEditingPrice(false),
        )}

        {!isFinalized && (
          <View>
            <Text style={[styles.label, styles.sectionLabel, { color: sl.detailLabel }]}>
              {t('secondLife.whatToDo')}
            </Text>
            <View style={styles.options}>
              {statusOptions.map(option => {
                const active = item.status === option.id;
                return (
                  <Touchable
                    key={option.id}
                    onPress={() => changeStatus(option.id)}
                    borderRadius={16}
                    style={[
                      styles.option,
                      active
                        ? { backgroundColor: option.bg, borderColor: option.border }
                        : { borderColor: sl.optionBorder },
                    ]}
                  >
                    <option.Icon size={18} color={active ? option.text : sl.optionText} />
                    <Text style={[styles.optionText, { color: active ? option.text : sl.optionText }]}>
                      {option.label}
                    </Text>
                  </Touchable>
                );
              })}
            </View>
          </View>
        )}

        {isEditingComment ? renderEditor(
          <View style={styles.labelRow}>
            <InfoIcon size={12} color={sl.detailLabel} />
            <Text style={[styles.label, { color: sl.detailLabel }]}>{t('secondLife.conditionComment')}</Text>
          </View>,
          <TextInput
            value={newComment}
            onChangeText={setNewComment}
            placeholder={t('secondLife.commentPlaceholder')}
            placeholderTextColor={sl.inputPlaceholder}
            multiline
            autoFocus
            style={[styles.input, styles.textarea, { backgroundColor: sl.inputBackground, color: sl.inputText }]}
          />,
          saveComment,
          () => setIsEditingComment(false),
        ) : item.conditionDescription ? (
          <View style={[styles.comment, { backgroundColor: sl.commentBackground, borderColor: sl.commentBorder }]}>
            <View style={styles.commentHead}>
              <View style={styles.labelRow}>
                <InfoIcon size={12} color={sl.commentLabel} />
                <Text style={[styles.label, { color: sl.commentLabel }]}>{t('secondLife.conditionComment')}</Text>
              </View>
              {!isFinalized && (
                <Touchable
                  onPress={startEditingComment}
                  borderRadius={8}
                  hitSlop={{
                    top: 8, bottom: 8, left: 8, right: 8,
                  }}
                  accessibilityLabel={t('secondLife.editComment')}
                >
                  <PencilIcon size={14} color={sl.commentLabel} />
                </Touchable>
              )}
            </View>
            <Text style={[styles.commentText, { color: sl.commentText }]}>“{item.conditionDescription}”</Text>
          </View>
        ) : !isFinalized ? (
          <Touchable
            onPress={startEditingComment}
            borderRadius={16}
            style={[styles.addComment, { borderColor: sl.addCommentBorder }]}
          >
            <PlusIcon size={14} color={sl.addCommentText} />
            <Text style={[styles.addCommentText, { color: sl.addCommentText }]}>{t('secondLife.addComment')}</Text>
          </Touchable>
        ) : null}

        {item.activityLog.length > 0 && (
          <View style={styles.history}>
            <Text style={[styles.label, { color: sl.detailLabel }]}>{t('secondLife.itemHistory')}</Text>
            {item.activityLog.slice().reverse().map((entry, index) => (
              <View
                // eslint-disable-next-line react/no-array-index-key
                key={index}
                style={[styles.historyRow, { backgroundColor: sl.historyBackground, borderColor: sl.historyBorder }]}
              >
                <CircleCheckIcon size={14} color={sl.historyCheck} />
                <View style={styles.historyText}>
                  <Text style={[styles.historyDesc, { color: sl.historyText }]}>{entry.description}</Text>
                  <Text style={[styles.historyTime, { color: sl.historyMeta }]}>
                    {new Date(entry.timestamp).toLocaleString(locale)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: sl.footerBorder }]}>
        {!isFinalized && (
          <Touchable
            onPress={() => sheetRef.current?.close(onReturnToCloset)}
            borderRadius={16}
            accessibilityLabel={t('secondLife.returnToCloset')}
            style={[styles.retire, { borderColor: sl.optionBorder }]}
          >
            <PackageIcon size={14} color={sl.optionText} />
            <Text style={[styles.footerText, { color: sl.optionText }]} numberOfLines={1}>
              {t('secondLife.removeFromShowcase')}
            </Text>
          </Touchable>
        )}
        <Touchable
          onPress={() => sheetRef.current?.close(onFinalize)}
          disabled={isFinalized}
          borderRadius={16}
          style={[
            styles.finalize,
            { backgroundColor: isFinalized ? sl.finalizedBackground : sl.buttonPrimary },
          ]}
        >
          <finalAction.Icon size={14} color={isFinalized ? sl.finalizedText : sl.buttonPrimaryText} />
          <Text
            style={[styles.footerText, { color: isFinalized ? sl.finalizedText : sl.buttonPrimaryText }]}
            numberOfLines={2}
          >
            {t(finalAction.key)}
          </Text>
        </Touchable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16,
  },
  headerIcon: { padding: 8, borderRadius: 12 },
  headerText: { flex: 1 },
  title: { fontSize: 18, fontWeight: '700' },
  label: {
    fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8,
  },
  sectionLabel: { marginBottom: 8, marginLeft: 4 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: 24, paddingBottom: 16, gap: 20 },
  imageBox: {
    aspectRatio: 1, borderRadius: 16, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  priceOverlay: {
    position: 'absolute', left: 12, right: 12, bottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 8, borderRadius: 12,
  },
  priceText: { fontSize: 15, fontWeight: '700', paddingLeft: 4 },
  priceEdit: { padding: 6, borderRadius: 8 },
  editor: { padding: 16, borderRadius: 16, gap: 10 },
  editorRow: { flexDirection: 'row', gap: 8 },
  editorSave: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 12,
  },
  editorSaveText: { fontSize: 14, fontWeight: '700' },
  editorCancel: { padding: 10, borderRadius: 12 },
  input: {
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14,
  },
  textarea: { minHeight: 80, textAlignVertical: 'top' },
  options: { flexDirection: 'row', gap: 8 },
  option: {
    flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 16, borderWidth: 2,
  },
  optionText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  comment: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 8 },
  commentHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  commentText: { fontSize: 14, fontStyle: 'italic', lineHeight: 20 },
  addComment: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed',
  },
  addCommentText: { fontSize: 12, fontWeight: '700' },
  history: { gap: 8 },
  historyRow: {
    flexDirection: 'row', gap: 12, padding: 12, borderRadius: 16, borderWidth: 1,
  },
  historyText: { flex: 1, gap: 4 },
  historyDesc: { fontSize: 14, lineHeight: 18 },
  historyTime: { fontSize: 10, fontWeight: '500' },
  footer: {
    flexDirection: 'row', gap: 8, paddingHorizontal: 24, paddingTop: 14, borderTopWidth: 1,
  },
  retire: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 8, borderRadius: 16, borderWidth: 2,
  },
  finalize: {
    flex: 1.4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 8, borderRadius: 16,
  },
  footerText: { fontSize: 12, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
});

export default ItemDetailSheet;
