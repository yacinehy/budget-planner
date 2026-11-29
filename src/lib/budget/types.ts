/** Mois au format 'YYYY-MM'. */
export type MonthKey = string;

/** Montant en centimes (entier). */
export type Cents = number;

export type ItemKind = "income" | "expense" | "pocket" | "saving";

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

/** Rentrée d'argent ponctuelle (remboursement, vente…) : ne compte que dans son mois. */
export interface OneOffIncome {
  id: string;
  /** Date ISO 'YYYY-MM-DD'. */
  received_on: string;
  label: string;
  amount_cents: Cents;
}

/** Relevé de ce qu'on a de côté à une date donnée (tous comptes d'épargne confondus). */
export interface SavingsBalance {
  id: string;
  /** Date ISO 'YYYY-MM-DD'. */
  noted_on: string;
  amount_cents: Cents;
}

/** Situation de départ : ce qu'il me restait pour vivre le jour où j'ai commencé, pour mon premier mois. */
export interface StartingPoint {
  month: MonthKey;
  /** Date ISO 'YYYY-MM-DD' de la déclaration : seuls les mouvements à partir de ce jour comptent ensuite. */
  date: string;
  amountCents: Cents;
}

export interface BudgetData {
  items: RecurringItem[];
  overrides: MonthOverride[];
  vouchers: Voucher[];
  wishes: WishlistItem[];
  unexpected: UnexpectedExpense[];
  oneOff: OneOffIncome[];
  savings: SavingsBalance[];
  /** Jour de paie (1–31) : la paie et ce qui suit comptent pour le mois suivant. Null = mois calendaire. */
  payday: number | null;
  /** Premier mois du report : à partir du suivant, chaque mois reçoit ce qui restait au précédent. Null = pas de report. */
  carryFrom: MonthKey | null;
  start: StartingPoint | null;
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

/** Un pocket : une enveloppe mise de côté pour un mois. */
export interface PocketBudget {
  line: ResolvedLine;
  allocated: Cents;
}

export interface MonthBudget {
  month: MonthKey;
  /** Revenus récurrents du mois. */
  income: Cents;
  /** Rentrées ponctuelles reçues dans le mois. */
  oneOffIncome: Cents;
  expenses: Cents;
  unexpectedSpent: Cents;
  contingency: Cents;
  /** max(imprévus réels, provision) : ce qui est retenu dans le calcul. */
  unexpectedCharged: Cents;
  /** Pockets du mois : des enveloppes mises de côté, déduites en entier. */
  pockets: PocketBudget[];
  pocketsAllocated: Cents;
  /** Virements vers l'épargne prévus ce mois-ci : ils quittent le reste à vivre. */
  savings: Cents;
  wishes: Cents;
  vouchers: Cents;
  /** Ce qui restait à la fin du mois précédent (négatif s'il finissait à découvert). */
  carryIn: Cents;
  /** Mois de départ : le montant déclaré, qui remplace revenus, charges et épargne de ce mois. Sinon null. */
  opening: Cents | null;
  remaining: Cents;
  lines: ResolvedLine[];
  wishShares: WishShare[];
  voucherUses: VoucherUse[];
}
