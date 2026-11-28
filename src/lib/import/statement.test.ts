import { describe, expect, it } from "vitest";
import { parseAmount, parseDate, parseStatement, StatementError } from "./statement";

describe("valeurs d'un relevé", () => {
  it("lit les dates courantes", () => {
    expect(parseDate("2026-11-29 14:02:11")).toBe("2026-11-29");
    expect(parseDate("29/11/2026")).toBe("2026-11-29");
    expect(parseDate("3.12.26")).toBe("2026-12-03");
    expect(parseDate("hier")).toBeNull();
  });

  it("lit les montants français et anglais", () => {
    expect(parseAmount("-12,50")).toBe(-1250);
    expect(parseAmount("−1 234,56 €")).toBe(-123456);
    expect(parseAmount("1.234,56")).toBe(123456);
    expect(parseAmount("1,234.56")).toBe(123456);
    expect(parseAmount("+35")).toBe(3500);
    expect(parseAmount("")).toBeNull();
  });
});

describe("relevé CSV", () => {
  it("lit un export Revolut, avec frais, et ignore les opérations annulées", () => {
    const csv = [
      "Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance",
      "CARD_PAYMENT,Current,2026-11-27 18:01:02,2026-11-28 09:00:00,Carrefour City,-23.40,0.00,EUR,COMPLETED,500.00",
      "CARD_PAYMENT,Current,2026-11-28 10:00:00,2026-11-29 09:00:00,Amazon,-15.00,0.50,EUR,COMPLETED,484.50",
      'TRANSFER,Current,2026-11-28 12:00:00,2026-11-28 12:00:00,"Remboursement, Léa",20.00,0.00,EUR,COMPLETED,504.50',
      "CARD_PAYMENT,Current,2026-11-29 12:00:00,,Uber,-9.99,0.00,EUR,REVERTED,504.50",
    ].join("\n");
    const { rows, skipped } = parseStatement(csv);
    expect(skipped).toBe(1);
    expect(rows).toEqual([
      { date: "2026-11-28", label: "Carrefour City", cents: 2340, kind: "expense" },
      { date: "2026-11-29", label: "Amazon", cents: 1550, kind: "expense" },
      { date: "2026-11-28", label: "Remboursement, Léa", cents: 2000, kind: "income" },
    ]);
  });

  it("lit un export de banque française avec débit et crédit séparés", () => {
    const csv = ["Date;Libellé;Débit euros;Crédit euros", "28/11/2026;CB MONOPRIX;12,30;", "27/11/2026;VIR CAF;;240,00"].join("\r\n");
    expect(parseStatement(csv).rows).toEqual([
      { date: "2026-11-28", label: "CB MONOPRIX", cents: 1230, kind: "expense" },
      { date: "2026-11-27", label: "VIR CAF", cents: 24000, kind: "income" },
    ]);
  });

  it("explique quand les colonnes manquent", () => {
    expect(() => parseStatement("Nom;Prénom\nA;B")).toThrow(StatementError);
  });
});
