/**
 * What an ambassador sees of themself in Círculo — zena `toSelfView`
 * (`src/lib/server/ambassadors.ts`, preview @65f4a70). Amounts are in cents of
 * the charge's currency, except the rules, which are in pesos.
 */

export interface TierRule {
  /** New subscribers in the month from which it applies */
  threshold: number;
  /** % of the first payment paid for those subscribers, instead of the commission */
  firstPaymentPercent: number;
}

export interface TaskRule {
  id: string;
  label: string;
  target: number;
}

export interface AmbassadorRules {
  commissionPercent: number;
  commissionMonths: number;
  retentionBonusMonth: number;
  /** Pesos. 0 = no bonus */
  retentionBonusAmount: number;
  tiers: TierRule[];
  tasks: TaskRule[];
  referralGems: number;
  /** Pesos */
  minPayout: number;
}

export interface Wallet {
  currency: string;
  earnedCents: number;
  paidCents: number;
  availableCents: number;
}

export type ContractStatus = 'pending' | 'signed' | 'superseded' | string;

export interface AmbassadorContract {
  id: string;
  version: number;
  fileName: string | null;
  status: ContractStatus;
  uploadedAt: string | null;
  /** Stamped by the server on the first `kind=document` fetch */
  downloadedAt: string | null;
  signedAt: string | null;
  signerName: string | null;
  documentHash: string | null;
}

export interface MonthTask {
  id: string;
  label: string;
  target: number;
  /** Approved evidences — the only ones that count */
  done: number;
  /** Evidences waiting for review */
  pending: number;
}

export interface AmbassadorMonth {
  month: string; // YYYY-MM
  visits: number;
  registrations: number;
  newSubscribers: number;
  commissionCents: number;
  currency: string;
  tier: TierRule | null;
  nextTier: TierRule | null;
  tierBonusCents: number;
  tierBonusEarned: boolean;
  tasks: MonthTask[];
  tasksMet: boolean;
  /** The month is over: its bonus is decided */
  closed: boolean;
  retentionCents: number;
}

export type EvidenceStatus = 'pending' | 'approved' | 'rejected';

export interface AmbassadorEvidence {
  id: string;
  taskId: string;
  month: string;
  status: EvidenceStatus;
  evidenceUrl: string | null;
  reviewNote: string | null;
  createdAt: string | null;
  reviewedAt: string | null;
}

export interface ReferredUserView {
  /** First name + last initial, never contact data */
  alias: string;
  plan: string | null;
  active: boolean;
  registeredAt: string | null;
  joinMonth: string | null;
  tenureMonths: number;
  commissionCents: number;
  currency: string;
}

export type LedgerKind = 'commission' | 'retention_bonus' | 'tier_bonus' | 'payout' | 'adjustment';

export interface LedgerEntryView {
  id: string;
  kind: LedgerKind;
  amountCents: number;
  currency: string;
  month: string;
  status: 'active' | 'reversed';
  reference: string | null;
  note: string | null;
  createdAt: string | null;
}

export interface AmbassadorBank {
  holder: string | null;
  bankName: string | null;
  clabe: string | null;
  rfc: string | null;
  updatedAt: string | null;
}

export interface AmbassadorSelf {
  name: string;
  code: string;
  link: string;
  joinedAt: string | null;
  instagram: string | null;
  tiktok: string | null;
  phone: string | null;
  rules: AmbassadorRules;
  totals: {
    visits: number;
    registrations: number;
    claims: number;
    subscribers: number;
    activeSubscribers: number;
  };
  wallet: Wallet[];
  bank: AmbassadorBank;
  contracts: AmbassadorContract[];
  payoutReadiness: { contractSigned: boolean; hasBank: boolean };
  months: AmbassadorMonth[];
  evidences: AmbassadorEvidence[];
  users: ReferredUserView[];
  ledger: LedgerEntryView[];
}

export type EditableField = 'instagram' | 'tiktok' | 'phone';
export type ContractFileKind = 'document' | 'signature' | 'selfie';
