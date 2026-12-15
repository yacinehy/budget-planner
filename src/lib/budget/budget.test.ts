import { describe, expect, it } from "vitest";
import {
  addMonths,
  budgetMonthOf,
  budgetPeriod,
  allocateVouchers,
  computeMonth,
  leftToSpend,
  openingForTarget,
  formatEuros,
  lastDay,
  monthDiff,
  parseEuros,
  projectMonths,
  projectSavings,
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
  oneOff: [],
  savings: [],
  payday: null,
  carryFrom: null,
  start: null,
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

describe("pockets", () => {
  const pocketData = (overrides: BudgetData["overrides"] = []): BudgetData =>
    base({
      items: [
        item({ id: "salaire", kind: "income", amount_cents: 200000 }),
        item({ id: "malaisie", kind: "pocket", label: "Malaisie", amount_cents: 30000 }),
      ],
      overrides,
    });

  it("déduit l'enveloppe en entier du reste à vivre", () => {
    const m = computeMonth(pocketData(), "2026-12");
    expect(m.pockets).toHaveLength(1);
    expect(m.pocketsAllocated).toBe(30000);
    expect(m.remaining).toBe(200000 - 30000);
  });

  it("applique la surcharge du mois à l'enveloppe", () => {
    const m = computeMonth(
      pocketData([{ id: "o", item_id: "malaisie", month: "2026-12", scope: "month", amount_cents: 45000, skipped: false }]),
      "2026-12",
    );
    expect(m.pockets[0].allocated).toBe(45000);
    expect(m.remaining).toBe(200000 - 45000);
  });

  it("ne compte pas un pocket ignoré ce mois-là", () => {
    const m = computeMonth(
      pocketData([{ id: "o", item_id: "malaisie", month: "2026-12", scope: "month", amount_cents: null, skipped: true }]),
      "2026-12",
    );
    expect(m.pockets).toHaveLength(0);
    expect(m.remaining).toBe(200000);
  });

  it("déduit aussi les dépenses du mois, en plus des pockets", () => {
    const d = pocketData();
    d.unexpected.push({ id: "x", spent_on: "2026-12-06", label: "Pharmacie", amount_cents: 1800, category: "autre" });
    const m = computeMonth(d, "2026-12");
    expect(m.unexpectedSpent).toBe(1800);
    expect(m.remaining).toBe(200000 - 30000 - 1800);
  });
});

describe("rentrées ponctuelles", () => {
  const data = base({
    items: [item({ id: "salaire", kind: "income", amount_cents: 200000 })],
    oneOff: [
      { id: "a", received_on: "2026-12-04", label: "Remboursement mutuelle", amount_cents: 6000 },
      { id: "b", received_on: "2026-12-20", label: "Vente Vinted", amount_cents: 3500 },
      { id: "c", received_on: "2027-01-02", label: "Autre mois", amount_cents: 99999 },
    ],
  });

  it("s'ajoutent au reste à vivre du mois où elles sont reçues", () => {
    const m = computeMonth(data, "2026-12");
    expect(m.oneOffIncome).toBe(9500);
    expect(m.income).toBe(200000);
    expect(m.remaining).toBe(209500);
  });

  it("ne se répètent pas sur les autres mois", () => {
    expect(computeMonth(data, "2026-11").oneOffIncome).toBe(0);
    expect(computeMonth(data, "2027-01").oneOffIncome).toBe(99999);
    expect(computeMonth(data, "2027-02").remaining).toBe(200000);
  });
});

describe("épargne", () => {
  const data = (over: Partial<BudgetData> = {}): BudgetData => ({
    ...base(),
    items: [
      item({ id: "salaire", kind: "income", amount_cents: 200000 }),
      item({ id: "loyer", kind: "expense", amount_cents: 80000 }),
      item({ id: "livret", kind: "saving", amount_cents: 10000 }),
    ],
    ...over,
  });

  it("déduit les virements d'épargne du reste à vivre", () => {
    const m = computeMonth(data(), "2026-03");
    expect(m.savings).toBe(10000);
    expect(m.remaining).toBe(200000 - 80000 - 10000);
  });

  it("prolonge le dernier relevé avec les virements prévus", () => {
    const d = data({
      savings: [
        { id: "a", noted_on: "2026-01-10", amount_cents: 100000 },
        { id: "b", noted_on: "2026-02-03", amount_cents: 105000 },
        { id: "c", noted_on: "2026-02-25", amount_cents: 110000 },
      ],
    });
    const { latest, points } = projectSavings(d, "2026-02", { horizon: 3 });
    expect(latest?.id).toBe("c");
    expect(points.map((p) => [p.month, p.amount, p.kind])).toEqual([
      ["2026-01", 100000, "actual"],
      ["2026-02", 110000, "actual"],
      ["2026-03", 120000, "projected"],
      ["2026-04", 130000, "projected"],
      ["2026-05", 140000, "projected"],
    ]);
  });

  it("peut ajouter le reste à vivre de chaque mois, y compris un découvert", () => {
    const d = data({
      savings: [{ id: "a", noted_on: "2026-02-28", amount_cents: 50000 }],
      overrides: [override({ item_id: "salaire", month: "2026-04", amount_cents: 0 })],
    });
    const { points } = projectSavings(d, "2026-02", { horizon: 2, withLeftover: true });
    // mars : +10 000 de virement +110 000 de reste ; avril : +10 000 −90 000 de découvert.
    expect(points.map((p) => p.amount)).toEqual([50000, 170000, 90000]);
  });

  it("part de zéro sans relevé", () => {
    const { latest, points } = projectSavings(data(), "2026-05", { horizon: 1 });
    expect(latest).toBeNull();
    expect(points.map((p) => [p.month, p.amount])).toEqual([
      ["2026-04", 0],
      ["2026-05", 10000],
      ["2026-06", 20000],
    ]);
  });
});

describe("jour de paie", () => {
  it("fait basculer la paie et ce qui suit sur le mois suivant", () => {
    expect(budgetMonthOf("2026-11-24", 25)).toBe("2026-11");
    expect(budgetMonthOf("2026-11-25", 25)).toBe("2026-12");
    expect(budgetMonthOf("2026-12-31", 25)).toBe("2027-01");
    expect(budgetMonthOf("2026-11-29", null)).toBe("2026-11");
  });

  it("ramène une paie le 31 au dernier jour des mois courts", () => {
    expect(budgetMonthOf("2026-04-30", 31)).toBe("2026-05");
    expect(budgetMonthOf("2026-04-29", 31)).toBe("2026-04");
  });

  it("donne les bornes du mois de budget", () => {
    expect(budgetPeriod("2026-12", 25)).toEqual({ start: "2026-11-25", end: "2026-12-24" });
    expect(budgetPeriod("2026-12", null)).toEqual({ start: "2026-12-01", end: "2026-12-31" });
    expect(budgetPeriod("2026-12", 1)).toEqual({ start: "2026-11-01", end: "2026-11-30" });
  });

  it("compte une dépense de fin novembre dans le budget de décembre", () => {
    const data = base({
      payday: 25,
      unexpected: [
        { id: "a", spent_on: "2026-11-20", label: "a", amount_cents: 1000, category: "autre" },
        { id: "b", spent_on: "2026-11-28", label: "b", amount_cents: 500, category: "autre" },
      ],
    });
    expect(computeMonth(data, "2026-11").unexpectedSpent).toBe(1000);
    expect(computeMonth(data, "2026-12").unexpectedSpent).toBe(500);
  });
});

describe("report du mois précédent", () => {
  const data = (over: Partial<BudgetData> = {}): BudgetData =>
    base({
      carryFrom: "2026-11",
      contingencyMonthly: 10000,
      items: [
        item({ id: "salaire", kind: "income", amount_cents: 100000 }),
        item({ id: "loyer", kind: "expense", amount_cents: 80000 }),
      ],
      unexpected: [{ id: "a", spent_on: "2026-11-10", label: "a", amount_cents: 2500, category: "autre" }],
      ...over,
    });

  it("ajoute ce qui restait en novembre au reste à vivre de décembre, provision non dépensée comprise", () => {
    // Novembre : 1000 − 800 − 100 de provision = 100 prévus ; seulement 25 dépensés → il reste 175.
    expect(computeMonth(data(), "2026-11").remaining).toBe(10000);
    const dec = computeMonth(data(), "2026-12");
    expect(dec.carryIn).toBe(17500);
    expect(dec.remaining).toBe(10000 + 17500);
  });

  it("cumule de mois en mois et reporte aussi un découvert", () => {
    const d = data({ overrides: [override({ item_id: "salaire", month: "2026-12", amount_cents: 0 })] });
    // Décembre : 0 − 800 − 0 de dépenses = −800, plus 175 reportés.
    expect(computeMonth(d, "2027-01").carryIn).toBe(17500 - 80000);
  });

  it("ne reporte rien avant le premier mois ni sans réglage", () => {
    expect(computeMonth(data(), "2026-11").carryIn).toBe(0);
    expect(computeMonth(data({ carryFrom: null }), "2026-12").carryIn).toBe(0);
  });
});

describe("situation de départ", () => {
  const data = base({
    payday: 25,
    carryFrom: "2026-12",
    start: { month: "2026-12", date: "2026-11-29", amountCents: 120000 },
    contingencyMonthly: 10000,
    items: [
      item({ id: "salaire", kind: "income", amount_cents: 150000 }),
      item({ id: "loyer", kind: "expense", amount_cents: 60000 }),
      item({ id: "livret", kind: "saving", amount_cents: 10000 }),
    ],
    unexpected: [
      { id: "avant", spent_on: "2026-11-27", label: "avant", amount_cents: 5000, category: "autre" },
      { id: "apres", spent_on: "2026-11-30", label: "après", amount_cents: 2000, category: "autre" },
    ],
  });

  it("part du montant déclaré, sans revenus ni charges ni provision, et ignore les dépenses d'avant", () => {
    const dec = computeMonth(data, "2026-12");
    expect(dec.opening).toBe(120000);
    expect(dec.expenses).toBe(0);
    expect(dec.savings).toBe(0);
    expect(dec.unexpectedSpent).toBe(2000);
    expect(dec.remaining).toBe(118000);
  });

  it("reprend le calcul normal ensuite, avec le report du mois de départ", () => {
    const jan = computeMonth(data, "2027-01");
    expect(jan.opening).toBeNull();
    expect(jan.carryIn).toBe(118000);
    expect(jan.remaining).toBe(118000 + 150000 - 60000 - 10000 - 10000);
  });

  it("ne reporte rien d'avant le départ, même si le report démarre plus tôt", () => {
    expect(computeMonth({ ...data, carryFrom: "2026-10" }, "2026-12").carryIn).toBe(0);
  });
});

describe("épargne et jour de paie", () => {
  it("compte un relevé de fin novembre dans décembre, puis ajoute le virement de janvier", () => {
    const data = base({
      payday: 25,
      savings: [{ id: "r", noted_on: "2026-11-29", amount_cents: 300000 }],
      items: [item({ id: "livret", kind: "saving", amount_cents: 100000, start_month: "2027-01" })],
    });
    const { points } = projectSavings(data, "2027-01", { horizon: 1 });
    expect(points.find((p) => p.month === "2026-12")?.amount).toBe(300000);
    expect(points.find((p) => p.month === "2027-01")?.amount).toBe(400000);
  });
});

describe("ce qu'on peut encore dépenser", () => {
  it("baisse à chaque dépense, même sous le budget du quotidien", () => {
    const d = (spent: number) =>
      base({
        contingencyMonthly: 10000,
        items: [item({ id: "salaire", kind: "income", amount_cents: 100000 })],
        unexpected: spent ? [{ id: "a", spent_on: "2026-03-05", label: "a", amount_cents: spent, category: "autre" }] : [],
      });
    expect(leftToSpend(computeMonth(d(0), "2026-03"))).toBe(100000);
    expect(leftToSpend(computeMonth(d(2500), "2026-03"))).toBe(97500);
    expect(leftToSpend(computeMonth(d(15000), "2026-03"))).toBe(85000);
  });
});

describe("recaler son montant", () => {
  const data = base({
    payday: 25,
    contingencyMonthly: 10000,
    carryFrom: "2026-12",
    start: { month: "2026-12", date: "2026-11-29", amountCents: 82900 },
    items: [
      item({ id: "salaire", kind: "income", amount_cents: 150000 }),
      item({ id: "loyer", kind: "expense", amount_cents: 60000 }),
      item({ id: "weekend", kind: "pocket", amount_cents: 15000, start_month: "2026-12", end_month: "2026-12" }),
    ],
    wishes: [wish({ id: "casque", price_cents: 10000, status: "planned", target_month: "2026-12", spread_months: 1 })],
    unexpected: [
      { id: "avant", spent_on: "2026-12-10", label: "avant", amount_cents: 3000, category: "autre" },
      { id: "aujourdhui", spent_on: "2026-12-15", label: "aujourd'hui", amount_cents: 2000, category: "autre" },
    ],
  });
  const recalibrated = (target: number) => ({
    ...data,
    start: { month: "2026-12", date: "2026-12-15", amountCents: openingForTarget(data, "2026-12", "2026-12-15", target) },
  });

  it("affiche exactement le montant saisi, enveloppes, achats prévus et dépenses du jour compris", () => {
    expect(leftToSpend(computeMonth(recalibrated(40000), "2026-12"))).toBe(40000);
    expect(leftToSpend(computeMonth(recalibrated(0), "2026-12"))).toBe(0);
  });

  it("baisse ensuite avec ce qu'on note, et ignore ce qui précède le recalage", () => {
    const d = recalibrated(40000);
    const later = { ...d, unexpected: [...d.unexpected, { id: "demain", spent_on: "2026-12-16", label: "demain", amount_cents: 1500, category: "autre" }] };
    expect(leftToSpend(computeMonth(later, "2026-12"))).toBe(38500);
  });

  it("repart de ce montant pour les mois suivants", () => {
    const jan = computeMonth(recalibrated(40000), "2027-01");
    expect(jan.carryIn).toBe(40000);
  });

  it("accepte un montant négatif (à découvert)", () => {
    expect(leftToSpend(computeMonth(recalibrated(-5000), "2026-12"))).toBe(-5000);
  });
});
