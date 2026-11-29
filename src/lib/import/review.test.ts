import { describe, expect, it } from "vitest";
import type { BudgetData } from "../budget";
import { reviewStatement } from "./review";
import type { StatementRow } from "./statement";

const data: BudgetData = {
  items: [
    { id: "sal", kind: "income", label: "Salaire", amount_cents: 152100, start_month: "2026-01", end_month: null },
    { id: "caf", kind: "income", label: "CAF", amount_cents: 24000, start_month: "2026-01", end_month: null },
    { id: "orange", kind: "expense", label: "Orange", amount_cents: 2200, start_month: "2026-01", end_month: null },
  ],
  overrides: [],
  vouchers: [],
  wishes: [],
  unexpected: [{ id: "u", spent_on: "2026-11-28", label: "Carrefour", amount_cents: 2340, category: "autre" }],
  oneOff: [],
  savings: [],
  payday: 25,
  carryFrom: null,
  start: null,
  contingencyMonthly: 0,
};

const row = (date: string, label: string, cents: number, kind: StatementRow["kind"] = "expense"): StatementRow => ({ date, label, cents, kind });

describe("tri d'un relevé importé", () => {
  it("garde le mois de budget, décoche les doublons et ce qui est déjà récurrent", () => {
    const { rows, otherMonths } = reviewStatement(
      [
        row("2026-11-20", "Boulangerie", 450), // novembre (avant la paie du 25) → autre mois
        row("2026-11-28", "CARREFOUR CITY", 2340), // déjà notée
        row("2026-11-29", "Prlv ORANGE SA", 2200), // charge Orange
        row("2026-11-25", "VIR SALAIRE ACME", 152100, "income"), // salaire
        row("2026-12-01", "Lidl", 3110), // nouvelle dépense
        row("2026-11-30", "Vente Vinted", 1500, "income"), // nouvelle rentrée
      ],
      data,
      "2026-12",
    );
    expect(otherMonths).toBe(1);
    expect(rows.map((r) => [r.row.label, r.selected])).toEqual([
      ["Lidl", true],
      ["Vente Vinted", true],
      ["Prlv ORANGE SA", false],
      ["CARREFOUR CITY", false],
      ["VIR SALAIRE ACME", false],
    ]);
    expect(rows.find((r) => r.row.label === "Prlv ORANGE SA")?.reason).toContain("Orange");
  });
});
