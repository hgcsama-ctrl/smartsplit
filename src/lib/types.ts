export type ID = string;

/**
 * Trust band drives the *tone* of the reminder, not the math.
 * - close: family / housemates / long friends → silent ledger, no chase
 * - regular: classmates / coworkers → gentle nudge, escalates slowly
 * - new: one-off / just met → upfront link, clear amount, no banter
 *
 * This replaces the brittle "4 culture templates" model. We don't classify
 * cultures — we classify the relationship strength the user reports.
 */
export type TrustLevel = "close" | "regular" | "new";

export interface Person {
  id: ID;
  name: string;
  emoji?: string;
  /** Optional trust band. Defaults to "regular" when missing. */
  trust?: TrustLevel;
}

export interface ReceiptItem {
  id: ID;
  name: string;
  qty: number;
  unitPriceCents: number;
  /** People who consumed this item. Empty = shared by all squad members. */
  consumerIds: ID[];
  /** Category for grouping long receipts in Allocate UI. */
  category?: string;
  /** Which source receipt this item came from (multi-receipt support). */
  sourceReceiptIndex?: number;
}

export interface Receipt {
  id: ID;
  title: string;
  placeName?: string;
  capturedAt: string;
  items: ReceiptItem[];
  serviceFeeRate: number; // 0.10 = 10%
  prepaidDepositCents: number;
  prepaidByPersonId?: ID;
}

export interface SplitResult {
  itemsSubtotalCents: number;
  serviceFeeCents: number;
  totalCents: number;
  perPerson: Array<{
    personId: ID;
    name: string;
    grossCents: number;
    creditCents: number;
    owedCents: number;
  }>;
}

export interface SettledRow {
  personId: ID;
  name: string;
  grossCents: number;
  creditCents: number;
  owedCents: number;
  /** Set true once the payer has confirmed receipt from this person. */
  paid: boolean;
  /** Times the payer has nudged this person. Drives escalating tone. */
  remindCount?: number;
  /** ISO timestamp of last reminder sent. */
  lastRemindedAt?: string;
}

export interface HistoryEntry {
  id: ID;
  title: string;
  placeName?: string;
  settledAt: string;
  totalCents: number;
  /** Whose card actually paid the bill at EFTPOS. They are the collector. */
  paidByPersonId?: ID;
  perPerson: SettledRow[];
}

export interface WalletTx {
  id: ID;
  /** Negative = expense paid out of pool; positive = top-up. */
  amountCents: number;
  label: string;
  at: string;
  byPersonId?: ID;
}

export interface CommonWallet {
  /** Each person's contribution to the shared pool (positive cents). */
  contributions: Record<ID, number>;
  /** Running ledger of pool top-ups and expenses. */
  ledger: WalletTx[];
}

export interface AppState {
  squad: Person[];
  receipt: Receipt | null;
  /** Past completed splits — the memory timeline. */
  history: HistoryEntry[];
  /** Group shared pool — optional, starts empty. */
  wallet: CommonWallet;
}
