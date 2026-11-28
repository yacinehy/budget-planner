/** Mois au format 'YYYY-MM'. */
export type MonthKey = string;

/** Montant en centimes (entier). */
export type Cents = number;

export type ItemKind = "income" | "expense";

export interface RecurringItem {
  id: string;
  kind: ItemKind;
  label: string;
  amount_cents: Cents;
  start_month: MonthKey;
  end_month: MonthKey | null;
}

export type OverrideScope = "month" | "onward";

export interface MonthOverride {
  id: string;
  item_id: string;
  month: MonthKey;
  scope: OverrideScope;
  amount_cents: Cents | null;
  skipped: boolean;
}

export interface Voucher {
  id: string;
  store: string;
  amount_cents: Cents;
  /** Date ISO 'YYYY-MM-DD'. */
  expires_on: string;
  used: boolean;
}

export type WishStatus = "wish" | "planned" | "bought";

export interface WishlistItem {
  id: string;
  name: string;
  price_cents: Cents;
  store: string | null;
  target_month: MonthKey | null;
  spread_months: number;
  status: WishStatus;
}

export interface UnexpectedExpense {
  id: string;
  /** Date ISO 'YYYY-MM-DD'. */
  spent_on: string;
  label: string;
  amount_cents: Cents;
  category: string;
}

export interface BudgetData {
  items: RecurringItem[];
  overrides: MonthOverride[];
  vouchers: Voucher[];
  wishes: WishlistItem[];
  unexpected: UnexpectedExpense[];
  contingencyMonthly: Cents;
}

export type AmountSource = "default" | "month" | "onward";

export interface ResolvedLine {
  item: RecurringItem;
  amount: Cents;
  skipped: boolean;
  source: AmountSource;
}

/** Une envie retenue pour le mois, avec la part qui tombe ce mois-ci. */
export interface WishShare {
  wish: WishlistItem;
  /** Part du prix imputée au mois (prix / étalement, reliquat sur le dernier mois). */
  share: Cents;
  /** Index du mois dans l'étalement (0 = premier mois). */
  installment: number;
}

export interface VoucherUse {
  voucher: Voucher;
  wishId: string;
  amount: Cents;
}

export interface MonthBudget {
  month: MonthKey;
  income: Cents;
  expenses: Cents;
  unexpectedSpent: Cents;
  contingency: Cents;
  /** max(imprévus réels, provision) : ce qui est retenu dans le calcul. */
  unexpectedCharged: Cents;
  wishes: Cents;
  vouchers: Cents;
  remaining: Cents;
  lines: ResolvedLine[];
  wishShares: WishShare[];
  voucherUses: VoucherUse[];
}
