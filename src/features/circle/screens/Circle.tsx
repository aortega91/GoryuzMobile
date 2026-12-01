import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import Touchable from '@components/Touchable';
import useCircleTheme from '@hooks/useCircleTheme';
import { ClipboardCheckIcon, TicketIcon, UsersIcon, WalletIcon } from '@assets/icons';
import { AppDispatch, RootState } from '@utilities/store';

import { loadCircle } from '../circleSlice';
import CodeTab from '../components/CodeTab';
import ComplianceTab from '../components/ComplianceTab';
import UsersTab from '../components/UsersTab';
import WalletTab from '../components/WalletTab';

type CircleTab = 'code' | 'compliance' | 'users' | 'wallet';

const TABS: { id: CircleTab; labelKey: string; Icon: typeof TicketIcon }[] = [
  { id: 'code', labelKey: 'circle.tabCode', Icon: TicketIcon },
  { id: 'compliance', labelKey: 'circle.tabCompliance', Icon: ClipboardCheckIcon },
  { id: 'users', labelKey: 'circle.tabUsers', Icon: UsersIcon },
  { id: 'wallet', labelKey: 'circle.tabWallet', Icon: WalletIcon },
];

const BOTTOM_TAB_HEIGHT = 56;
const SCREEN_PADDING = 16;

/**
 * Círculo GORYUZ — zena `CircleView` at phone width: title + description,
 * the active tab's content, and the tabs in a bottom bar (Código ·
 * Cumplimiento · Usuarios · Billetera). Only reachable by ambassadors: the
 * drawer hides it unless `/ambassador/me` answered.
 */
function Circle() {
  const { t } = useTranslation();
  const c = useCircleTheme().circle;
  const dispatch = useDispatch<AppDispatch>();
  const insets = useSafeAreaInsets();

  const data = useSelector((state: RootState) => state.circle.data);
  const status = useSelector((state: RootState) => state.circle.status);

  const [activeTab, setActiveTab] = useState<CircleTab>('code');
  const [refreshing, setRefreshing] = useState(false);

  const bottomBarTotalHeight = BOTTOM_TAB_HEIGHT + insets.bottom;

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await dispatch(loadCircle());
    } finally {
      setRefreshing(false);
    }
  }, [dispatch]);

  if (!data) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: c.background }]}>
        {status === 'loading' || status === 'idle' ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={c.loader} />
            <Text style={[styles.loadingText, { color: c.textMuted }]}>{t('circle.loading')}</Text>
          </View>
        ) : (
          <Text style={[styles.loadingText, { color: c.textSecondary }]}>
            {t('circle.notAmbassador')}
          </Text>
        )}
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { paddingBottom: bottomBarTotalHeight + 24 }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={c.loader} />
        }
      >
        <View style={styles.header}>
          <Text testID="circle.title" style={[styles.title, { color: c.headerTitle }]}>{t('circle.title')}</Text>
          <Text style={[styles.subtitle, { color: c.headerSubtitle }]}>
            {t('circle.description')}
          </Text>
        </View>

        {activeTab === 'code' && <CodeTab data={data} />}
        {activeTab === 'compliance' && <ComplianceTab data={data} />}
        {activeTab === 'users' && <UsersTab data={data} />}
        {activeTab === 'wallet' && <WalletTab data={data} />}
      </ScrollView>

      {/* Bottom submodules bar — zena's mobile nav */}
      <View
        style={[
          styles.bottomBar,
          {
            height: bottomBarTotalHeight,
            paddingBottom: insets.bottom,
            backgroundColor: c.bottomBarBackground,
            borderTopColor: c.bottomBarBorder,
          },
        ]}
      >
        {TABS.map(({ id, labelKey, Icon }) => {
          const isActive = activeTab === id;
          const color = isActive ? c.bottomBarActive : c.bottomBarInactive;
          return (
            <Touchable
              key={id}
              testID={`circle.tab.${id}`}
              accessibilityState={{ selected: isActive }}
              onPress={() => setActiveTab(id)}
              borderRadius={8}
              style={styles.bottomTabItem}
            >
              <Icon size={20} color={color} />
              <Text style={[styles.bottomTabLabel, { color }]} numberOfLines={1}>
                {t(labelKey)}
              </Text>
            </Touchable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  loadingText: { fontSize: 14, textAlign: 'center' },
  content: { paddingHorizontal: SCREEN_PADDING, paddingTop: 16, gap: 16 },
  // zena header: `mb-6`, title text-2xl bold, description text-sm mt-1
  header: { marginBottom: 8 },
  title: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  subtitle: { fontSize: 14, lineHeight: 20, marginTop: 4 },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    paddingHorizontal: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bottomTabItem: {
    flex: 1,
    height: BOTTOM_TAB_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  bottomTabLabel: { fontSize: 10, lineHeight: 15, fontWeight: '600' },
});

export default Circle;
