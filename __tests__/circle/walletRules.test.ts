import { bankFormState, formatClabe, walletLists } from '@features/circle/circleRules';
import { LedgerEntryView } from '@features/circle/types';

describe('formatClabe', () => {
  it('groups 3-3-11-1', () => {
    expect(formatClabe('012180000118359719')).toBe('012 180 00011835971 9');
    expect(formatClabe('0121')).toBe('012 1');
    expect(formatClabe('')).toBe('');
  });
});

describe('bankFormState', () => {
  const base = { holder: 'Ana Ruiz', clabe: '012180000118359713', bankName: '', rfc: '' };

  it('is ready with a known bank and a valid CLABE', () => {
    expect(bankFormState(base)).toMatchObject({ clabeOk: true, detectedBank: 'BBVA México', ready: true });
  });

  it('counts missing digits and blocks saving', () => {
    expect(bankFormState({ ...base, clabe: '0121' })).toMatchObject({ missingDigits: 14, complete: false, ready: false });
  });

  it('flags a wrong check digit', () => {
    expect(bankFormState({ ...base, clabe: '012180000118359712' })).toMatchObject({ complete: true, clabeOk: false, ready: false });
  });

  it('asks for the bank name when the code is unknown', () => {
    const unknown = { ...base, clabe: '032180000118359719' };
    expect(bankFormState(unknown)).toMatchObject({ clabeOk: true, detectedBank: null, ready: false });
    expect(bankFormState({ ...unknown, bankName: 'Mi banco' }).ready).toBe(true);
  });

  it('needs a 5+ char holder and a valid RFC when given', () => {
    expect(bankFormState({ ...base, holder: 'Ana' }).ready).toBe(false);
    expect(bankFormState({ ...base, rfc: 'XX' })).toMatchObject({ rfcOk: false, ready: false });
    expect(bankFormState({ ...base, rfc: 'GODE561231GR8' }).ready).toBe(true);
  });
});

describe('walletLists', () => {
  const entry = (over: Partial<LedgerEntryView>): LedgerEntryView => ({
    id: Math.random().toString(),
    kind: 'commission',
    amountCents: 1000,
    currency: 'mxn',
    month: '2026-12',
    status: 'active',
    reference: null,
    note: null,
    createdAt: null,
    ...over,
  });
  const ledger = [
    entry({ amountCents: 1000 }),
    entry({ amountCents: 500, status: 'reversed' }),
    entry({ kind: 'tier_bonus', amountCents: 2000, month: '2026-11' }),
    entry({ kind: 'payout', amountCents: -1500 }),
    entry({ kind: 'payout', amountCents: -700, status: 'reversed' }),
  ];

  it('lists reversed earnings but leaves them out of the total', () => {
    const { earnings, earningsTotal } = walletLists(ledger, '2026-12', 'all');
    expect(earnings).toHaveLength(2);
    expect(earningsTotal).toBe(1000);
  });

  it('sums every month with "all" and keeps only active payouts as positives', () => {
    const { earningsTotal, payouts, payoutsTotal } = walletLists(ledger, 'all', 'all');
    expect(earningsTotal).toBe(3000);
    expect(payouts).toHaveLength(1);
    expect(payoutsTotal).toBe(1500);
  });
});
