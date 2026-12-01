/**
 * Círculo rules that the app shows — the pure pieces of zena
 * `src/lib/ambassadors.ts` (preview @65f4a70) the end-user module needs.
 * Keep in sync with zena when it changes them.
 */
import {
  AmbassadorMonth,
  AmbassadorRules,
  LedgerEntryView,
  ReferredUserView,
  Wallet,
} from './types';

/** zena's `LOCALES`: money and months are shown in Mexican Spanish by default. */
export function circleLocale(language: string | undefined): string {
  if (language?.startsWith('en')) return 'en-US';
  if (language?.startsWith('pt')) return 'pt-BR';
  return 'es-MX';
}

export const EMPTY_WALLET: Wallet = {
  currency: 'mxn',
  earnedCents: 0,
  paidCents: 0,
  availableCents: 0,
};

export function formatMoney(cents: number, currency = 'mxn', locale = 'es-MX'): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency.toUpperCase(),
      maximumFractionDigits: 2,
    }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency.toUpperCase()}`;
  }
}

// ─── Bank details (Mexico) ───────────────────────────────────────────────────

/** Banks by the CLABE's first three digits. Not Banxico's full list. */
export const MX_BANKS: Record<string, string> = {
  '002': 'Banamex',
  '012': 'BBVA México',
  '014': 'Santander',
  '021': 'HSBC',
  '030': 'BanBajío',
  '036': 'Inbursa',
  '042': 'Mifel',
  '044': 'Scotiabank',
  '058': 'Banregio',
  '062': 'Afirme',
  '072': 'Banorte',
  '127': 'Banco Azteca',
  '130': 'Compartamos',
  '137': 'BanCoppel',
  '638': 'Nu México',
  '646': 'STP',
  '722': 'Mercado Pago',
};

export const normalizeClabe = (raw: string) => raw.replace(/\D/g, '');

/** 18 digits and the last one is the 3-7-1 check digit of the first 17. */
export function isValidClabe(raw: string): boolean {
  const clabe = normalizeClabe(raw);
  if (!/^\d{18}$/.test(clabe)) return false;
  const weights = [3, 7, 1];
  const sum = clabe
    .slice(0, 17)
    .split('')
    .reduce((total, digit, i) => total + ((Number(digit) * weights[i % 3]) % 10), 0);
  return (10 - (sum % 10)) % 10 === Number(clabe[17]);
}

export const bankFromClabe = (raw: string): string | null =>
  MX_BANKS[normalizeClabe(raw).slice(0, 3)] ?? null;

/** RFC of a person (13) or a company (12). Optional. */
export const isValidRfc = (raw: string) =>
  /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(raw.trim().toUpperCase());

/** `•••• 1234` */
export const maskClabe = (clabe: string | null | undefined) =>
  clabe ? `•••• ${clabe.slice(-4)}` : null;

// ─── Month cards (zena CircleView) ───────────────────────────────────────────

/** Where a month's tier bonus stands. It is earned on its own, no approval. */
export function tierBonusStatusKey(month: AmbassadorMonth): string {
  if (month.tierBonusEarned) return 'circle.bonusEarned';
  if (month.closed) return 'circle.bonusLost';
  if (month.tasksMet) return 'circle.bonusOnTrack';
  return 'circle.bonusNeedsTasks';
}

/**
 * What a month adds up to. What's already credited counts for sure; the
 * current month's tier bonus only while its tasks are met (else it wouldn't
 * be earned).
 */
export function monthEarnings(month: AmbassadorMonth): { tierCents: number; totalCents: number } {
  const tierCents =
    month.tierBonusEarned || (!month.closed && month.tier && month.tasksMet) ? month.tierBonusCents : 0;
  return { tierCents, totalCents: month.commissionCents + month.retentionCents + tierCents };
}

/** Active subscribers within two months of the retention bonus month. */
export function upcomingRetention(users: ReferredUserView[], rules: AmbassadorRules): number {
  return users.filter(
    user =>
      user.active &&
      user.joinMonth &&
      user.tenureMonths < rules.retentionBonusMonth &&
      user.tenureMonths >= rules.retentionBonusMonth - 2,
  ).length;
}

/** The current month (newest, still open) is the only one that takes evidences. */
export function isCurrentMonth(month: AmbassadorMonth, months: AmbassadorMonth[]): boolean {
  return month.month === months[0]?.month && !month.closed;
}

// ─── Billetera ───────────────────────────────────────────────────────────────

/** `012 180 00011835971 9` — groups that read and dictate well (zena BankSheet). */
export const formatClabe = (digits: string) =>
  [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 17), digits.slice(17)]
    .filter(Boolean)
    .join(' ');

/** zena BankSheet's live checks: what the form shows and whether it can save. */
export function bankFormState(input: { holder: string; clabe: string; bankName: string; rfc: string }) {
  const digits = normalizeClabe(input.clabe);
  const complete = digits.length === 18;
  const clabeOk = complete && isValidClabe(digits);
  const detectedBank = digits.length >= 3 ? bankFromClabe(digits) : null;
  const rfcOk = !input.rfc.trim() || isValidRfc(input.rfc);
  const ready =
    input.holder.trim().length >= 5 && clabeOk && rfcOk && (!!detectedBank || !!input.bankName.trim());
  return { digits, complete, clabeOk, detectedBank, rfcOk, ready, missingDigits: 18 - digits.length };
}

/**
 * zena WalletTab lists: earnings (everything but payouts, reversed shown
 * but not summed) and payouts (active only, stored negative), each filtered
 * by month (`all` = every month).
 */
export function walletLists(ledger: LedgerEntryView[], earningsMonth: string, payoutsMonth: string) {
  const ofMonth = (selected: string) => (entry: LedgerEntryView) =>
    selected === 'all' || entry.month === selected;
  const earnings = ledger.filter(entry => entry.kind !== 'payout' && ofMonth(earningsMonth)(entry));
  const payouts = ledger.filter(
    entry => entry.kind === 'payout' && entry.status === 'active' && ofMonth(payoutsMonth)(entry),
  );
  const earningsTotal = earnings
    .filter(entry => entry.status === 'active')
    .reduce((sum, entry) => sum + entry.amountCents, 0);
  const payoutsTotal = payouts.reduce((sum, entry) => sum - entry.amountCents, 0);
  return { earnings, payouts, earningsTotal, payoutsTotal };
}
