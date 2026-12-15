import { addMonths, budgetMonthOf, firstDay, isWithin, monthDiff } from "./months";
import type {
  BudgetData,
  Cents,
  MonthBudget,
  MonthKey,
  MonthOverride,
  PocketBudget,
  RecurringItem,
  ResolvedLine,
  SavingsBalance,
  Voucher,
  VoucherUse,
  WishlistItem,
  WishShare,
} from "./types";

// ───────────────────────── Lignes récurrentes ─────────────────────────

/** Montant effectif d'une ligne pour un mois, ou null si la ligne n'existe pas ce mois-là. */
export function resolveLine(
  item: RecurringItem,
  overrides: MonthOverride[],
  month: MonthKey,
): ResolvedLine | null {
  if (!isWithin(month, item.start_month, item.end_month)) return null;

  const own = overrides.filter((o) => o.item_id === item.id);
  const exact = own.find((o) => o.scope === "month" && o.month === month);
  if (exact) {
    return exact.skipped
      ? { item, amount: 0, skipped: true, source: "month" }
      : { item, amount: exact.amount_cents ?? 0, skipped: false, source: "month" };
  }

  const onward = own
    .filter((o) => o.scope === "onward" && o.month <= month)
    .sort((a, b) => (a.month < b.month ? 1 : -1))[0];
  if (onward) {
    return { item, amount: onward.amount_cents ?? 0, skipped: false, source: "onward" };
  }

  return { item, amount: item.amount_cents, skipped: false, source: "default" };
}

export function resolveLines(
  items: RecurringItem[],
  overrides: MonthOverride[],
  month: MonthKey,
): ResolvedLine[] {
  return items
    .map((item) => resolveLine(item, overrides, month))
    .filter((line): line is ResolvedLine => line !== null);
}

export function sumLines(lines: ResolvedLine[], kind: RecurringItem["kind"]): Cents {
  return lines
    .filter((l) => l.item.kind === kind && !l.skipped)
    .reduce((acc, l) => acc + l.amount, 0);
}

// ───────────────────────── Envies et étalement ─────────────────────────

/** Découpe un montant en `parts` entiers ; le reliquat tombe sur la dernière part. */
export function splitAmount(total: Cents, parts: number): Cents[] {
  const n = Math.max(1, Math.floor(parts));
  const base = Math.floor(total / n);
  const out = Array.from({ length: n }, () => base);
  out[n - 1] += total - base * n;
  return out;
}

/** Une envie compte dans le budget si elle est planifiée ou achetée sur un mois. */
export function isScheduled(wish: WishlistItem): wish is WishlistItem & { target_month: MonthKey } {
  return wish.status !== "wish" && wish.target_month !== null;
}

/** Index de l'échéance de `wish` tombant sur `month`, ou null. */
export function installmentIndex(wish: WishlistItem, month: MonthKey): number | null {
  if (!isScheduled(wish)) return null;
  const i = monthDiff(wish.target_month, month);
  return i >= 0 && i < wish.spread_months ? i : null;
}

export function wishSharesFor(wishes: WishlistItem[], month: MonthKey): WishShare[] {
  const shares: WishShare[] = [];
  for (const wish of wishes) {
    const i = installmentIndex(wish, month);
    if (i === null) continue;
    shares.push({ wish, installment: i, share: splitAmount(wish.price_cents, wish.spread_months)[i] });
  }
  return shares;
}

// ───────────────────────── Bons d'achat ─────────────────────────

export function normalizeStore(store: string): string {
  return store
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function storesMatch(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  const na = normalizeStore(a);
  return na.length > 0 && na === normalizeStore(b);
}

/** Un bon est utilisable pour un achat du mois s'il n'expire pas avant le début du mois. */
export function voucherUsableIn(voucher: Voucher, month: MonthKey): boolean {
  return !voucher.used && voucher.expires_on >= firstDay(month);
}

export interface VoucherCandidate {
  wish: WishlistItem;
  /** Mois d'achat (premier mois de l'étalement). */
  purchaseMonth: MonthKey;
}

/**
 * Répartit les bons sur les envies, par ordre chronologique d'achat.
 * Chaque bon sert une seule fois ; plusieurs bons peuvent se cumuler sur une envie,
 * sans jamais dépasser son prix. Les bons qui expirent le plus tôt partent en premier.
 */
export function allocateVouchers(
  candidates: VoucherCandidate[],
  vouchers: Voucher[],
): Map<string, VoucherUse[]> {
  const pool = [...vouchers].sort((a, b) => a.expires_on.localeCompare(b.expires_on));
  const taken = new Set<string>();
  const result = new Map<string, VoucherUse[]>();

  const ordered = candidates
    .map((c, index) => ({ ...c, index }))
    .sort((a, b) => a.purchaseMonth.localeCompare(b.purchaseMonth) || a.index - b.index);

  for (const { wish, purchaseMonth } of ordered) {
    let left = wish.price_cents;
    const uses: VoucherUse[] = [];
    for (const v of pool) {
      if (left <= 0) break;
      if (taken.has(v.id) || !storesMatch(v.store, wish.store) || !voucherUsableIn(v, purchaseMonth)) {
        continue;
      }
      const amount = Math.min(v.amount_cents, left);
      uses.push({ voucher: v, wishId: wish.id, amount });
      taken.add(v.id);
      left -= amount;
    }
    if (uses.length) result.set(wish.id, uses);
  }
  return result;
}

/** Candidats pour les bons : envies planifiées ou achetées, au mois de leur achat. */
export function scheduledCandidates(wishes: WishlistItem[]): VoucherCandidate[] {
  return wishes.filter(isScheduled).map((wish) => ({ wish, purchaseMonth: wish.target_month }));
}

export function totalUses(uses: VoucherUse[] | undefined): Cents {
  return (uses ?? []).reduce((acc, u) => acc + u.amount, 0);
}

// ───────────────────────── Pockets et dépenses ─────────────────────────

/** Les pockets du mois : des enveloppes déduites en entier du reste à vivre. */
export function pocketsFor(data: BudgetData, month: MonthKey): PocketBudget[] {
  return resolveLines(
    data.items.filter((i) => i.kind === "pocket"),
    data.overrides,
    month,
  )
    .filter((l) => !l.skipped)
    .map((line) => ({ line, allocated: line.amount }));
}

/** Dépenses notées dans le mois de budget (du jour de paie au jour de paie suivant, s'il est réglé). */
export function expensesIn(data: Pick<BudgetData, "unexpected" | "payday">, month: MonthKey) {
  return data.unexpected.filter((u) => budgetMonthOf(u.spent_on, data.payday) === month);
}

/** Rentrées ponctuelles reçues dans le mois. */
export function oneOffIn(data: Pick<BudgetData, "oneOff" | "payday">, month: MonthKey) {
  return data.oneOff.filter((r) => budgetMonthOf(r.received_on, data.payday) === month);
}

export function unexpectedSpentIn(data: Pick<BudgetData, "unexpected" | "payday">, month: MonthKey): Cents {
  return expensesIn(data, month).reduce((acc, u) => acc + u.amount_cents, 0);
}

// ───────────────────────── Reste à vivre ─────────────────────────

/**
 * Reste à vivre = revenus + rentrées ponctuelles − charges − virements d'épargne − pockets − max(dépenses, provision)
 * − envies du mois + bons applicables.
 * Les bons sont étalés comme l'envie qu'ils financent, pour que chaque mois reste cohérent.
 */
function computeOwnMonth(data: BudgetData, month: MonthKey): MonthBudget {
  // Mois de départ : le montant déclaré tient lieu de revenus, charges et épargne (déjà passés),
  // et seuls les mouvements notés à partir du jour de la déclaration comptent.
  const start = data.start?.month === month ? data.start : null;
  const counts = (date: string) => !start || date >= start.date;

  const lines = resolveLines(data.items, data.overrides, month);
  const income = start ? start.amountCents : sumLines(lines, "income");
  const oneOffIncome = oneOffIn(data, month)
    .filter((r) => counts(r.received_on))
    .reduce((acc, r) => acc + r.amount_cents, 0);
  const expenses = start ? 0 : sumLines(lines, "expense");
  const savings = start ? 0 : sumLines(lines, "saving");

  const unexpectedSpent = expensesIn(data, month)
    .filter((u) => counts(u.spent_on))
    .reduce((acc, u) => acc + u.amount_cents, 0);
  const contingency = start ? 0 : data.contingencyMonthly;
  const unexpectedCharged = Math.max(unexpectedSpent, contingency);

  const pockets = pocketsFor(data, month);
  const pocketsAllocated = pockets.reduce((acc, p) => acc + p.allocated, 0);

  const wishShares = wishSharesFor(data.wishes, month);
  const allocation = allocateVouchers(scheduledCandidates(data.wishes), data.vouchers);

  const voucherUses: VoucherUse[] = [];
  let vouchersTotal = 0;
  for (const { wish, installment } of wishShares) {
    const uses = allocation.get(wish.id);
    if (!uses) continue;
    vouchersTotal += splitAmount(totalUses(uses), wish.spread_months)[installment];
    voucherUses.push(...uses);
  }

  const wishesTotal = wishShares.reduce((acc, s) => acc + s.share, 0);

  return {
    month,
    income,
    oneOffIncome,
    expenses,
    unexpectedSpent,
    contingency,
    unexpectedCharged,
    pockets,
    pocketsAllocated,
    savings,
    wishes: wishesTotal,
    vouchers: vouchersTotal,
    carryIn: 0,
    opening: start ? start.amountCents : null,
    remaining: income + oneOffIncome - expenses - savings - pocketsAllocated - unexpectedCharged - wishesTotal + vouchersTotal,
    lines,
    wishShares,
    voucherUses,
  };
}

/**
 * Ce qui reste vraiment à la fin d'un mois : la provision non dépensée est libérée,
 * seules les dépenses réelles comptent.
 */
function closingOf(own: MonthBudget): Cents {
  return leftToSpend(own);
}

/**
 * Ce qu'on peut encore dépenser ce mois-ci, tel qu'on le montre : le reste à vivre, plus la part du budget
 * du quotidien (provision) pas encore dépensée. Chaque dépense notée le fait baisser tout de suite.
 */
export function leftToSpend(b: MonthBudget): Cents {
  return b.remaining + b.unexpectedCharged - b.unexpectedSpent;
}

/**
 * Recaler le mois : « il me reste exactement `target` à dépenser, à cette date ».
 * Renvoie le montant de départ à enregistrer pour que le chiffre affiché vaille `target` tout de suite
 * (enveloppes, achats prévus et mouvements déjà notés ce jour-là compris), puis bouge avec ce qu'on note ensuite.
 */
export function openingForTarget(data: BudgetData, month: MonthKey, date: string, target: Cents): Cents {
  const probe = computeMonth({ ...data, start: { month, date, amountCents: 0 } }, month);
  return target - leftToSpend(probe);
}

/** Garde-fou : on ne remonte pas le report au-delà de 10 ans. */
const MAX_CARRY_MONTHS = 120;

/** Report reçu par `month` : la somme de ce qui restait à la fin de chaque mois depuis `carryFrom`. */
export function carryInto(data: BudgetData, month: MonthKey): Cents {
  if (!data.carryFrom) return 0;
  // Rien n'est reporté depuis un mois antérieur à la situation de départ.
  const origin = data.start && data.start.month > data.carryFrom ? data.start.month : data.carryFrom;
  if (month <= origin) return 0;
  const from = monthDiff(origin, month) > MAX_CARRY_MONTHS ? addMonths(month, -MAX_CARRY_MONTHS) : origin;
  let carry = 0;
  for (let m = from; m < month; m = addMonths(m, 1)) carry += closingOf(computeOwnMonth(data, m));
  return carry;
}

/**
 * Reste à vivre = report du mois précédent + revenus + rentrées ponctuelles − charges − virements d'épargne − pockets
 * − max(dépenses, provision) − envies du mois + bons applicables.
 */
export function computeMonth(data: BudgetData, month: MonthKey): MonthBudget {
  const own = computeOwnMonth(data, month);
  const carryIn = carryInto(data, month);
  return { ...own, carryIn, remaining: own.remaining + carryIn };
}

// ───────────────────────── Simulation ─────────────────────────

/** Reste à vivre sur plusieurs mois consécutifs (pour voir l'effet d'un étalement). */
export function projectMonths(data: BudgetData, from: MonthKey, count: number): MonthBudget[] {
  return Array.from({ length: count }, (_, i) => computeMonth(data, addMonths(from, i)));
}

// ───────────────────────── Épargne ─────────────────────────

export interface SavingsPoint {
  month: MonthKey;
  amount: Cents;
  /** "actual" : un relevé noté ; "projected" : prolongé avec le plan enregistré. */
  kind: "actual" | "projected";
  /** Ce qui s'ajoute ce mois-là dans la projection (virements, et reste à vivre si demandé). */
  added: Cents;
}

export interface SavingsProjection {
  /** Dernier relevé, point de départ de la projection (null si aucun). */
  latest: SavingsBalance | null;
  points: SavingsPoint[];
}

/** Le dernier relevé de chaque mois, du plus ancien au plus récent. */
export function monthlyBalances(balances: SavingsBalance[], payday: number | null = null): SavingsBalance[] {
  const byMonth = new Map<MonthKey, SavingsBalance>();
  for (const b of balances) {
    const m = budgetMonthOf(b.noted_on, payday);
    const kept = byMonth.get(m);
    if (!kept || b.noted_on > kept.noted_on) byMonth.set(m, b);
  }
  return [...byMonth.values()].sort((a, b) => a.noted_on.localeCompare(b.noted_on));
}

/**
 * Courbe de l'épargne : les relevés passés (au plus `history` mois avant `from`), puis une projection
 * jusqu'à `from + horizon` mois. Le dernier relevé est réputé inclure les virements de son mois ;
 * chaque mois suivant ajoute ses virements prévus et, si `withLeftover`, son reste à vivre
 * (qui peut être négatif et entamer l'épargne). Sans relevé, on part de zéro le mois précédant `from`.
 */
export function projectSavings(
  data: BudgetData,
  from: MonthKey,
  { horizon, withLeftover = false, history = 6 }: { horizon: number; withLeftover?: boolean; history?: number },
): SavingsProjection {
  const monthly = monthlyBalances(data.savings, data.payday);
  const monthOf = (b: SavingsBalance) => budgetMonthOf(b.noted_on, data.payday);
  const latest = monthly.at(-1) ?? null;
  const oldest = addMonths(from, -history);
  const end = addMonths(from, horizon);

  const points: SavingsPoint[] = monthly
    .filter((b) => monthOf(b) >= oldest && monthOf(b) <= end)
    .map((b) => ({ month: monthOf(b), amount: b.amount_cents, kind: "actual", added: 0 }));

  const startMonth = latest ? monthOf(latest) : addMonths(from, -1);
  let balance = latest?.amount_cents ?? 0;
  if (!latest) points.push({ month: startMonth, amount: 0, kind: "projected", added: 0 });

  for (let m = addMonths(startMonth, 1); m <= end; m = addMonths(m, 1)) {
    const budget = computeMonth(data, m);
    // Seul le résultat propre du mois part en épargne : le report vient du mois d'avant, déjà compté.
    const added = budget.savings + (withLeftover ? budget.remaining - budget.carryIn : 0);
    balance += added;
    if (m >= oldest) points.push({ month: m, amount: balance, kind: "projected", added });
  }
  return { latest, points };
}

// ───────────────────────── Alertes bons ─────────────────────────

export type VoucherState = "ok" | "soon" | "expired" | "used";

export function voucherState(voucher: Voucher, today: string, soonDays = 30): VoucherState {
  if (voucher.used) return "used";
  if (voucher.expires_on < today) return "expired";
  return daysBetween(today, voucher.expires_on) <= soonDays ? "soon" : "ok";
}

export function daysBetween(fromIso: string, toIso: string): number {
  const ms = Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}
