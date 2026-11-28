import { addMonths, firstDay, isWithin, monthDiff, monthOfDate } from "./months";
import type {
  BudgetData,
  Cents,
  MonthBudget,
  MonthKey,
  MonthOverride,
  RecurringItem,
  ResolvedLine,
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

/** Dernier mois d'une envie étalée. */
export function lastInstallmentMonth(wish: WishlistItem & { target_month: MonthKey }): MonthKey {
  return addMonths(wish.target_month, wish.spread_months - 1);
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

// ───────────────────────── Imprévus ─────────────────────────

export function unexpectedSpentIn(data: Pick<BudgetData, "unexpected">, month: MonthKey): Cents {
  return data.unexpected
    .filter((u) => monthOfDate(u.spent_on) === month)
    .reduce((acc, u) => acc + u.amount_cents, 0);
}

// ───────────────────────── Reste à vivre ─────────────────────────

/**
 * Reste à vivre = revenus − charges − max(imprévus, provision) − envies du mois + bons applicables.
 * Les bons sont étalés comme l'envie qu'ils financent, pour que chaque mois reste cohérent.
 */
export function computeMonth(data: BudgetData, month: MonthKey): MonthBudget {
  const lines = resolveLines(data.items, data.overrides, month);
  const income = sumLines(lines, "income");
  const expenses = sumLines(lines, "expense");

  const unexpectedSpent = unexpectedSpentIn(data, month);
  const contingency = data.contingencyMonthly;
  const unexpectedCharged = Math.max(unexpectedSpent, contingency);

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
    expenses,
    unexpectedSpent,
    contingency,
    unexpectedCharged,
    wishes: wishesTotal,
    vouchers: vouchersTotal,
    remaining: income - expenses - unexpectedCharged - wishesTotal + vouchersTotal,
    lines,
    wishShares,
    voucherUses,
  };
}

// ───────────────────────── Simulation ─────────────────────────

export interface SimulationPick {
  /** Mois du premier versement. */
  startMonth: MonthKey;
  spread: number;
}

/**
 * Applique les envies cochées dans la simulation : elles sont traitées comme planifiées
 * à partir du mois choisi. Les envies déjà achetées ne bougent pas.
 */
export function applySimulation(
  wishes: WishlistItem[],
  picks: ReadonlyMap<string, SimulationPick>,
): WishlistItem[] {
  return wishes.map((w) => {
    if (w.status === "bought") return w;
    const pick = picks.get(w.id);
    if (pick) {
      return { ...w, status: "planned", target_month: pick.startMonth, spread_months: pick.spread };
    }
    // Une envie planifiée mais décochée sort de la simulation.
    return w.status === "planned" ? { ...w, status: "wish" } : w;
  });
}

/** Reste à vivre sur plusieurs mois consécutifs (pour voir l'effet d'un étalement). */
export function projectMonths(data: BudgetData, from: MonthKey, count: number): MonthBudget[] {
  return Array.from({ length: count }, (_, i) => computeMonth(data, addMonths(from, i)));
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
