import { describe, expect, it } from "vitest";
import {
  addMonths,
  allocateVouchers,
  applySimulation,
  computeMonth,
  formatEuros,
  lastDay,
  monthDiff,
  parseEuros,
  projectMonths,
  resolveLine,
  scheduledCandidates,
  splitAmount,
  storesMatch,
  voucherState,
  type BudgetData,
  type MonthOverride,
  type RecurringItem,
  type Voucher,
  type WishlistItem,
} from "./index";

const item = (p: Partial<RecurringItem> & Pick<RecurringItem, "id" | "kind" | "amount_cents">): RecurringItem => ({
  label: p.id,
  start_month: "2026-01",
  end_month: null,
  ...p,
});

const override = (p: Partial<MonthOverride> & Pick<MonthOverride, "item_id" | "month">): MonthOverride => ({
  id: `${p.item_id}-${p.month}-${p.scope ?? "month"}`,
  scope: "month",
  amount_cents: null,
  skipped: false,
  ...p,
});

const wish = (p: Partial<WishlistItem> & Pick<WishlistItem, "id" | "price_cents">): WishlistItem => ({
  name: p.id,
  store: null,
  target_month: null,
  spread_months: 1,
  status: "wish",
  ...p,
});

const voucher = (p: Partial<Voucher> & Pick<Voucher, "id" | "store" | "amount_cents">): Voucher => ({
  expires_on: "2027-12-31",
  used: false,
  ...p,
});

const base = (p: Partial<BudgetData> = {}): BudgetData => ({
  items: [],
  overrides: [],
  vouchers: [],
  wishes: [],
  unexpected: [],
  contingencyMonthly: 0,
  ...p,
});

describe("mois", () => {
  it("ajoute des mois en passant l'année", () => {
    expect(addMonths("2026-11", 3)).toBe("2027-02");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
  it("calcule l'écart entre deux mois", () => {
    expect(monthDiff("2026-11", "2027-02")).toBe(3);
  });
  it("trouve le dernier jour du mois", () => {
    expect(lastDay("2028-02")).toBe("2028-02-29");
  });
});

describe("argent", () => {
  it("lit les saisies françaises", () => {
    expect(parseEuros("12")).toBe(1200);
    expect(parseEuros("12,5")).toBe(1250);
    expect(parseEuros("1 234,56 €")).toBe(123456);
    expect(parseEuros("abc")).toBeNull();
    expect(parseEuros("12,345")).toBeNull();
  });
  it("formate en euros", () => {
    expect(formatEuros(123400).replace(/\s/g, " ")).toBe("1 234 €");
    expect(formatEuros(2990).replace(/\s/g, " ")).toBe("29,90 €");
  });
});

describe("résolution d'une ligne", () => {
  const loyer = item({ id: "loyer", kind: "expense", amount_cents: 70000, start_month: "2026-03", end_month: "2026-12" });

  it("est absente hors de sa période", () => {
    expect(resolveLine(loyer, [], "2026-02")).toBeNull();
    expect(resolveLine(loyer, [], "2027-01")).toBeNull();
  });

  it("prend la valeur par défaut", () => {
    expect(resolveLine(loyer, [], "2026-05")).toMatchObject({ amount: 70000, source: "default" });
  });

  it("applique un nouveau montant à partir d'un mois et pour la suite", () => {
    const o = [override({ item_id: "loyer", month: "2026-06", scope: "onward", amount_cents: 72000 })];
    expect(resolveLine(loyer, o, "2026-05")?.amount).toBe(70000);
    expect(resolveLine(loyer, o, "2026-06")).toMatchObject({ amount: 72000, source: "onward" });
    expect(resolveLine(loyer, o, "2026-11")?.amount).toBe(72000);
  });

  it("retient le dernier changement 'pour la suite' antérieur au mois", () => {
    const o = [
      override({ item_id: "loyer", month: "2026-04", scope: "onward", amount_cents: 71000 }),
      override({ item_id: "loyer", month: "2026-09", scope: "onward", amount_cents: 73000 }),
    ];
    expect(resolveLine(loyer, o, "2026-08")?.amount).toBe(71000);
    expect(resolveLine(loyer, o, "2026-10")?.amount).toBe(73000);
  });

  it("une surcharge du mois l'emporte sur un changement 'pour la suite'", () => {
    const o = [
      override({ item_id: "loyer", month: "2026-04", scope: "onward", amount_cents: 71000 }),
      override({ item_id: "loyer", month: "2026-05", amount_cents: 0, skipped: true }),
    ];
    expect(resolveLine(loyer, o, "2026-05")).toMatchObject({ skipped: true, amount: 0 });
    expect(resolveLine(loyer, o, "2026-06")?.amount).toBe(71000);
  });
});

describe("étalement", () => {
  it("met le reliquat sur la dernière part", () => {
    expect(splitAmount(10000, 3)).toEqual([3333, 3333, 3334]);
    expect(splitAmount(500, 1)).toEqual([500]);
  });
});

describe("bons d'achat", () => {
  it("compare les enseignes sans casse ni accents", () => {
    expect(storesMatch("Fnac", " FNAC ")).toBe(true);
    expect(storesMatch("Décathlon", "decathlon")).toBe(true);
    expect(storesMatch("Fnac", "Darty")).toBe(false);
    expect(storesMatch(null, "Fnac")).toBe(false);
  });

  it("ne dépasse jamais le prix et n'utilise un bon qu'une fois", () => {
    const wishes = [
      wish({ id: "a", price_cents: 3000, store: "Fnac", status: "planned", target_month: "2026-12" }),
      wish({ id: "b", price_cents: 8000, store: "fnac", status: "planned", target_month: "2027-01" }),
    ];
    const vouchers = [voucher({ id: "v1", store: "FNAC", amount_cents: 5000 })];
    const alloc = allocateVouchers(scheduledCandidates(wishes), vouchers);
    expect(alloc.get("a")?.[0].amount).toBe(3000);
    expect(alloc.has("b")).toBe(false);
  });

  it("ignore les bons expirés avant le mois d'achat ou déjà utilisés", () => {
    const wishes = [wish({ id: "a", price_cents: 3000, store: "Fnac", status: "planned", target_month: "2027-02" })];
    const alloc = allocateVouchers(scheduledCandidates(wishes), [
      voucher({ id: "old", store: "Fnac", amount_cents: 1000, expires_on: "2027-01-31" }),
      voucher({ id: "used", store: "Fnac", amount_cents: 1000, used: true }),
    ]);
    expect(alloc.size).toBe(0);
  });

  it("signale l'expiration proche", () => {
    const v = voucher({ id: "v", store: "x", amount_cents: 100, expires_on: "2026-12-10" });
    expect(voucherState(v, "2026-11-28")).toBe("soon");
    expect(voucherState(v, "2026-10-01")).toBe("ok");
    expect(voucherState(v, "2026-12-11")).toBe("expired");
  });
});

describe("reste à vivre", () => {
  const data = base({
    items: [
      item({ id: "salaire", kind: "income", amount_cents: 165000 }),
      item({ id: "caf", kind: "income", amount_cents: 21000 }),
      item({ id: "loyer", kind: "expense", amount_cents: 70000 }),
      item({ id: "box", kind: "expense", amount_cents: 3000 }),
    ],
    contingencyMonthly: 10000,
  });

  it("revenus − charges − provision quand les imprévus sont plus bas", () => {
    const m = computeMonth(
      { ...data, unexpected: [{ id: "u", spent_on: "2026-12-03", label: "Pharmacie", amount_cents: 2500, category: "santé" }] },
      "2026-12",
    );
    expect(m.income).toBe(186000);
    expect(m.expenses).toBe(73000);
    expect(m.unexpectedSpent).toBe(2500);
    expect(m.unexpectedCharged).toBe(10000);
    expect(m.remaining).toBe(186000 - 73000 - 10000);
  });

  it("retient les imprévus réels quand ils dépassent la provision", () => {
    const m = computeMonth(
      {
        ...data,
        unexpected: [
          { id: "u1", spent_on: "2026-12-03", label: "Garage", amount_cents: 18000, category: "voiture" },
          { id: "u2", spent_on: "2026-11-30", label: "Hors mois", amount_cents: 99999, category: "autre" },
        ],
      },
      "2026-12",
    );
    expect(m.unexpectedCharged).toBe(18000);
  });

  it("déduit les envies et ajoute les bons, étalés de la même façon", () => {
    const d = {
      ...data,
      wishes: [wish({ id: "velo", price_cents: 60000, store: "Decathlon", status: "planned" as const, target_month: "2026-12", spread_months: 3 })],
      vouchers: [voucher({ id: "v", store: "Décathlon", amount_cents: 3000 })],
    };
    const [dec, jan, feb, mar] = projectMonths(d, "2026-12", 4);
    expect(dec.wishes).toBe(20000);
    expect(dec.vouchers).toBe(1000);
    expect(jan.wishes).toBe(20000);
    expect(feb.vouchers).toBe(1000);
    expect(mar.wishes).toBe(0);
    expect(dec.remaining).toBe(186000 - 73000 - 10000 - 20000 + 1000);
  });

  it("ignore une ligne sautée ce mois-là", () => {
    const m = computeMonth(
      { ...data, overrides: [override({ item_id: "box", month: "2026-12", skipped: true })] },
      "2026-12",
    );
    expect(m.expenses).toBe(70000);
  });
});

describe("simulation", () => {
  it("coche, décoche et étale des envies sans toucher aux achats", () => {
    const wishes = [
      wish({ id: "a", price_cents: 1000 }),
      wish({ id: "b", price_cents: 2000, status: "planned", target_month: "2026-12" }),
      wish({ id: "c", price_cents: 3000, status: "bought", target_month: "2026-12" }),
    ];
    const sim = applySimulation(wishes, new Map([["a", { startMonth: "2026-12", spread: 2 }]]));
    expect(sim[0]).toMatchObject({ status: "planned", target_month: "2026-12", spread_months: 2 });
    expect(sim[1].status).toBe("wish");
    expect(sim[2].status).toBe("bought");

    const m = computeMonth(base({ wishes: sim }), "2026-12");
    expect(m.wishes).toBe(500 + 3000);
  });
});
