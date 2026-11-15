import React, { useMemo, useState } from 'react';
import {
  FlatList, StyleSheet, Text, View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import Touchable from '@components/Touchable';
import AuthedImage from '@components/AuthedImage';
import useCommunityTheme from '@hooks/useCommunityTheme';
import useSecondLifeTheme from '@hooks/useSecondLifeTheme';
import { MessageIcon, ShirtIcon } from '@assets/icons';
import { FilterButton, FilterSheet } from '@features/secondLife/components/StatusFilter';
import { SecondLifeItem, SecondLifeStatus } from '@features/secondLife/types';
import { CommunityUser } from '../types';

type ShowcaseStatus = 'sale' | 'gift' | 'trade';
type ShowcaseFilter = 'all' | ShowcaseStatus;
const SHOWCASE_STATUSES: SecondLifeStatus[] = ['sale', 'gift', 'trade'];

interface FriendProfileProps {
  friend: CommunityUser;
  onChat: () => void;
}

/**
 * A friend's showcase (zena FriendDetailView): their avatar, name and handle with a
 * chat shortcut, then every Segunda Vida item they offer, filtered by type with the
 * same Filtrar button as Segunda Vida. Items already handed over aren't shown.
 */
function FriendProfile({ friend, onChat }: FriendProfileProps) {
  const c = useCommunityTheme().community;
  const sl = useSecondLifeTheme().secondLife;
  const { t } = useTranslation();
  const [filter, setFilter] = useState<ShowcaseFilter>('all');
  const [filterOpen, setFilterOpen] = useState(false);

  const showcaseItems = useMemo(
    () => (friend.secondLifeItems ?? []).filter(item => SHOWCASE_STATUSES.includes(item.status)),
    [friend.secondLifeItems],
  );
  const activeItems = filter === 'all'
    ? showcaseItems
    : showcaseItems.filter(item => item.status === filter);

  const statusLabels: Record<ShowcaseStatus, string> = {
    sale: t('secondLife.statusSale'),
    gift: t('secondLife.statusGift'),
    trade: t('secondLife.statusTrade'),
  };
  const filterOptions: { id: ShowcaseFilter; label: string }[] = [
    { id: 'all', label: t('secondLife.filterAll') },
    ...(['sale', 'gift', 'trade'] as ShowcaseStatus[]).map(id => ({
      id,
      label: `${statusLabels[id]} (${showcaseItems.filter(item => item.status === id).length})`,
    })),
  ];

  const badgeColors: Record<ShowcaseStatus, { bg: string; text: string }> = {
    sale: { bg: sl.badgeSaleBackground, text: sl.badgeSaleText },
    gift: { bg: sl.badgeGiftBackground, text: sl.badgeGiftText },
    trade: { bg: sl.badgeTradeBackground, text: sl.badgeTradeText },
  };

  const renderItem = ({ item }: { item: SecondLifeItem }) => {
    const status = item.status as ShowcaseStatus;
    return (
      <View style={[styles.card, { backgroundColor: sl.cardBackground, borderColor: sl.cardBorder }]}>
        <View style={[styles.cardImage, { backgroundColor: sl.emptyIcon }]}>
          {item.imageData ? (
            <AuthedImage data={item.imageData} style={styles.cardImageFull} resizeMode="cover" />
          ) : (
            <ShirtIcon size={28} color={sl.cardMeta} strokeWidth={1.5} />
          )}
        </View>
        <View style={styles.cardBody}>
          <Text style={[styles.cardName, { color: sl.cardName }]} numberOfLines={1}>{item.name}</Text>
          <Text style={[styles.cardMeta, { color: sl.cardMeta }]} numberOfLines={1}>{item.category}</Text>
          <View style={styles.cardFooter}>
            <View style={[styles.badge, { backgroundColor: badgeColors[status].bg }]}>
              <Text style={[styles.badgeText, { color: badgeColors[status].text }]}>
                {statusLabels[status]}
              </Text>
            </View>
            {status === 'sale' ? (
              <Text style={[styles.cardPrice, { color: sl.cardMeta }]}>
                {item.price ? `$${item.price}` : '—'}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    );
  };

  const header = (
    <View style={styles.header}>
      <View style={styles.identity}>
        <AuthedImage
          data={friend.avatarUrl}
          fallbackUri={`https://i.pravatar.cc/120?u=${friend.id}`}
          style={[styles.avatar, { borderColor: c.avatarBorder }]}
        />
        <View style={styles.identityText}>
          <Text style={[styles.name, { color: c.cardTitle }]} numberOfLines={1}>{friend.name}</Text>
          {friend.handle ? (
            <Text style={[styles.handle, { color: c.cardSubtitle }]} numberOfLines={1}>
              @{friend.handle}
            </Text>
          ) : null}
        </View>
        <Touchable
          style={[styles.chatBtn, { backgroundColor: c.followBackground }]}
          onPress={onChat}
          borderRadius={22}
          accessibilityLabel={t('community.chat')}
        >
          <MessageIcon size={18} color={c.followText} strokeWidth={2} />
        </Touchable>
      </View>

      <View style={styles.filterRow}>
        <Text style={[styles.count, { color: c.cardSubtitle }]}>
          {t('community.itemsCount', { count: activeItems.length })}
        </Text>
        <FilterButton
          activeLabel={filter === 'all' ? null : statusLabels[filter]}
          onPress={() => setFilterOpen(true)}
        />
      </View>
    </View>
  );

  const empty = (
    <View style={[styles.empty, { borderColor: sl.cardBorder }]}>
      <Text style={[styles.emptyText, { color: sl.emptyText }]}>
        {showcaseItems.length > 0
          ? t('community.noItemsWithFilters')
          : t('community.friendNoItems', { name: friend.name })}
      </Text>
      {showcaseItems.length > 0 ? (
        <Touchable onPress={() => setFilter('all')} borderRadius={8} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={[styles.emptyAction, { color: c.followBackground }]}>
            {t('secondLife.filterAll')}
          </Text>
        </Touchable>
      ) : null}
    </View>
  );

  return (
    <View style={styles.root}>
      <FlatList
        data={activeItems}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.gridContent}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        showsVerticalScrollIndicator={false}
      />
      {filterOpen && (
        <FilterSheet
          options={filterOptions}
          value={filter}
          onChange={setFilter}
          onClose={() => setFilterOpen(false)}
        />
      )}
    </View>
  );
}

const CARD_GAP = 10;

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingTop: 16, gap: 8 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
  },
  identityText: { flex: 1, gap: 2 },
  name: { fontSize: 22, fontWeight: '800' },
  handle: { fontSize: 14 },
  chatBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginRight: -16,
  },
  count: { fontSize: 12 },
  gridContent: { paddingHorizontal: 16, paddingBottom: 24, gap: CARD_GAP },
  gridRow: { gap: CARD_GAP },
  card: {
    width: '48%',
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardImage: {
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Absolute fill: a percentage-sized child collapses inside a centered container.
  cardImageFull: { ...StyleSheet.absoluteFillObject },
  cardBody: { padding: 10, gap: 3 },
  cardName: { fontSize: 13, fontWeight: '600' },
  cardMeta: { fontSize: 11 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  cardPrice: { fontSize: 11, fontWeight: '600' },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  empty: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 40,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 12,
  },
  emptyText: { fontSize: 14, textAlign: 'center' },
  emptyAction: { fontSize: 14, fontWeight: '700' },
});

export default FriendProfile;
