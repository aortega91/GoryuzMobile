import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Touchable from '@components/Touchable';
import useCircleTheme from '@hooks/useCircleTheme';
import { ChevronDownIcon, LandmarkIcon } from '@assets/icons';
import { EMPTY_WALLET, maskClabe, walletLists } from '../circleRules';
import { AmbassadorSelf, LedgerKind } from '../types';
import { Section, Tile, circleStyles, useCircleFormat } from './CirclePieces';
import MonthFilter, { ALL_MONTHS } from './MonthFilter';
import { MonthEarningsCard } from './MonthCards';
import BankSheet from './BankSheet';

const KIND_KEYS: Record<LedgerKind, string> = {
  commission: 'circle.kindCommission',
  retention_bonus: 'circle.kindRetention',
  tier_bonus: 'circle.kindTier',
  payout: 'circle.kindPayout',
  adjustment: 'circle.kindAdjustment',
};

/** zena `Collapsible`: the header shows the total so it needn't be opened. */
function Collapsible({
  title,
  summary,
  open,
  onToggle,
  children,
  testID,
}: {
  testID?: string;
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const c = useCircleTheme().circle;
  return (
    <View style={[styles.collapsible, { backgroundColor: c.sectionBackground, borderColor: c.sectionBorder }]}>
      <Touchable
        testID={testID}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        borderRadius={24}
        style={styles.collapsibleHeader}
      >
        <Text style={[styles.collapsibleTitle, { color: c.textPrimary }]}>{title}</Text>
        <View style={styles.collapsibleRight}>
          <Text style={[styles.collapsibleSummary, { color: c.textSecondary }]}>{summary}</Text>
          <View style={open ? styles.chevronOpen : undefined}>
            <ChevronDownIcon size={18} color={c.textSecondary} />
          </View>
        </View>
      </Touchable>
      {open && <View style={styles.collapsibleBody}>{children}</View>}
    </View>
  );
}

/**
 * Billetera — zena `WalletTab`: bank details, what's missing to get paid,
 * the wallet per currency, the current month, earnings month by month and
 * the payout history.
 */
function WalletTab({ data }: { data: AmbassadorSelf }) {
  const { t, money, date } = useCircleFormat();
  const c = useCircleTheme().circle;
  const wallets = data.wallet.length ? data.wallet : [EMPTY_WALLET];
  const thisMonth = data.months[0];

  const [bankOpen, setBankOpen] = useState(false);
  const [earningsOpen, setEarningsOpen] = useState(true);
  const [payoutsOpen, setPayoutsOpen] = useState(false);
  const [earningsMonth, setEarningsMonth] = useState(thisMonth?.month ?? ALL_MONTHS);
  const [payoutsMonth, setPayoutsMonth] = useState(ALL_MONTHS);

  const { earnings, payouts, earningsTotal, payoutsTotal } = walletLists(
    data.ledger,
    earningsMonth,
    payoutsMonth,
  );
  const { contractSigned, hasBank } = data.payoutReadiness;
  const divider = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.divider };

  return (
    <View style={styles.stack}>
      {/* Bank details on top: it's where the money goes. */}
      <View style={styles.bankRow}>
        <Text testID="wallet.bank" style={[styles.bankText, { color: c.textSecondary }]} numberOfLines={1}>
          {hasBank ? `${data.bank.bankName} · ${maskClabe(data.bank.clabe)}` : t('circle.bankMissing')}
        </Text>
        <Touchable
          testID="wallet.bankButton"
          onPress={() => setBankOpen(true)}
          borderRadius={20}
          style={[styles.bankBtn, { backgroundColor: c.sectionBackground, borderColor: c.inputBorder }]}
        >
          <LandmarkIcon size={14} color={c.textPrimary} />
          <Text style={[styles.bankBtnText, { color: c.textPrimary }]}>
            {hasBank ? t('circle.bankEdit') : t('circle.bankAdd')}
          </Text>
        </Touchable>
      </View>

      {(!contractSigned || !hasBank) && (
        <View testID="wallet.payoutBlocked" style={[styles.warning, { backgroundColor: c.warning.background, borderColor: c.warning.border }]}>
          <Text style={[styles.warningTitle, { color: c.warning.text }]}>{t('circle.payoutBlocked')}</Text>
          {!contractSigned && (
            <Text style={[styles.warningItem, { color: c.warning.text }]}>· {t('circle.payoutNeedsContract')}</Text>
          )}
          {!hasBank && (
            <Text style={[styles.warningItem, { color: c.warning.text }]}>· {t('circle.payoutNeedsBank')}</Text>
          )}
        </View>
      )}

      {wallets.map(wallet => (
        <Section key={wallet.currency}>
          <Text style={[styles.earnedLabel, { color: c.textSecondary }]}>{t('circle.earned')}</Text>
          <Text testID="wallet.earned" style={[styles.earned, { color: c.textPrimary }]}>{money(wallet.earnedCents, wallet.currency)}</Text>
          <View style={[circleStyles.tileGrid, styles.walletTiles]}>
            <Tile
              style={circleStyles.tileHalf}
              label={t('circle.available')}
              value={money(wallet.availableCents, wallet.currency)}
              tone={c.success.text}
            />
            <Tile
              style={circleStyles.tileHalf}
              label={t('circle.paid')}
              value={money(wallet.paidCents, wallet.currency)}
            />
          </View>
          <Text style={[styles.minPayout, { color: c.textSecondary }]}>
            {t('circle.minPayout', { amount: money(data.rules.minPayout * 100) })}
          </Text>
        </Section>
      ))}

      {/* The current month, same as in Cumplimiento. */}
      {thisMonth && <MonthEarningsCard data={data} month={thisMonth} />}

      <Collapsible
        testID="wallet.movements"
        title={t('circle.movements')}
        summary={money(earningsTotal)}
        open={earningsOpen}
        onToggle={() => setEarningsOpen(v => !v)}
      >
        <View style={styles.filterRow}>
          <MonthFilter
            testID="wallet.movementsMonth"
            months={data.months}
            value={earningsMonth}
            onChange={setEarningsMonth}
            title={t('circle.movements')}
            allowAll
          />
        </View>
        {earnings.length === 0 ? (
          <Text style={[styles.empty, { color: c.textSecondary }]}>{t('circle.movementsEmpty')}</Text>
        ) : (
          earnings.map((entry, index) => {
            const reversed = entry.status === 'reversed';
            return (
              <View key={entry.id} style={[styles.entry, index > 0 && divider, reversed && styles.reversed]}>
                <View style={styles.entryTexts}>
                  <Text style={[styles.entryKind, { color: c.textPrimary }]}>
                    {t(KIND_KEYS[entry.kind] ?? 'circle.kindAdjustment')}
                  </Text>
                  <Text style={[styles.entryMeta, { color: c.textSecondary }]}>
                    {date(entry.createdAt)}
                    {reversed ? ` · ${t('circle.reversed')}` : ''}
                    {entry.note ? ` · ${entry.note}` : ''}
                  </Text>
                </View>
                <Text style={[styles.entryAmount, { color: c.textPrimary }]}>
                  {money(entry.amountCents, entry.currency)}
                </Text>
              </View>
            );
          })
        )}
      </Collapsible>

      <Collapsible
        testID="wallet.payouts"
        title={t('circle.payouts')}
        summary={money(payoutsTotal)}
        open={payoutsOpen}
        onToggle={() => setPayoutsOpen(v => !v)}
      >
        <View style={styles.filterRow}>
          <MonthFilter
            testID="wallet.payoutsMonth"
            months={data.months}
            value={payoutsMonth}
            onChange={setPayoutsMonth}
            title={t('circle.payouts')}
            allowAll
          />
        </View>
        {payouts.length === 0 ? (
          <Text style={[styles.empty, { color: c.textSecondary }]}>{t('circle.payoutsEmpty')}</Text>
        ) : (
          payouts.map((payout, index) => (
            <View key={payout.id} style={[styles.entry, index > 0 && divider]}>
              <View style={styles.entryTexts}>
                <Text style={[styles.payoutDate, { color: c.textPrimary }]}>{date(payout.createdAt)}</Text>
                {!!payout.reference && (
                  <Text style={[styles.entryMeta, { color: c.textMuted }]}>{payout.reference}</Text>
                )}
              </View>
              <Text style={[styles.entryAmount, { color: c.textPrimary }]}>
                {money(-payout.amountCents, payout.currency)}
              </Text>
            </View>
          ))
        )}
      </Collapsible>

      {bankOpen && <BankSheet data={data} onClose={() => setBankOpen(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 20 },
  bankRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  bankText: { fontSize: 14, flexShrink: 1 },
  bankBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  bankBtnText: { fontSize: 12, fontWeight: '700' },
  warning: { borderRadius: 16, borderWidth: 1, padding: 16 },
  warningTitle: { fontSize: 14, fontWeight: '700' },
  warningItem: { fontSize: 14, marginTop: 4 },
  earnedLabel: { fontSize: 12 },
  earned: { fontSize: 30, lineHeight: 36, fontWeight: '900' },
  walletTiles: { marginTop: 16 },
  minPayout: { fontSize: 12, marginTop: 12 },
  collapsible: { borderRadius: 24, borderWidth: 1 },
  collapsibleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 20,
  },
  collapsibleTitle: { fontSize: 16, fontWeight: '700', flexShrink: 1 },
  collapsibleRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  collapsibleSummary: { fontSize: 14, fontWeight: '600' },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  collapsibleBody: { paddingHorizontal: 20, paddingBottom: 20, marginTop: -4 },
  filterRow: { alignItems: 'flex-end', marginBottom: 8 },
  empty: { fontSize: 14 },
  entry: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12 },
  reversed: { opacity: 0.5 },
  entryTexts: { flexShrink: 1, minWidth: 0 },
  entryKind: { fontSize: 14, fontWeight: '600' },
  entryMeta: { fontSize: 12 },
  payoutDate: { fontSize: 14 },
  entryAmount: { fontSize: 14, fontWeight: '700' },
});

export default WalletTab;
