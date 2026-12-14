import { budgetMonthOf, normalizeStore, resolveLines, type BudgetData, type MonthKey } from "../budget";
import type { StatementRow } from "./statement";

export interface ReviewedRow {
  row: StatementRow;
  /** Coché par défaut : une vraie dépense ou rentrée du mois, pas encore notée. */
  selected: boolean;
  /** Pourquoi la ligne est décochée par défaut. */
  reason: string | null;
}

export interface Review {
  rows: ReviewedRow[];
  /** Lignes du fichier qui tombent dans un autre mois de budget. */
  otherMonths: number;
}

/**
 * Trie les lignes d'un relevé pour le mois de budget `month` :
 * - les lignes d'autres mois sont mises de côté ;
 * - une ligne déjà notée (même jour, même montant, même sens) est décochée ;
 * - une ligne qui ressemble à une charge, un virement d'épargne ou un revenu récurrent est décochée,
 *   pour ne pas la compter deux fois.
 */
export function reviewStatement(rows: StatementRow[], data: BudgetData, month: MonthKey): Review {
  const startDate = data.start?.month === month ? data.start.date : null;
  const inMonth = rows.filter((r) => budgetMonthOf(r.date, data.payday) === month && (!startDate || r.date >= startDate));
  const lines = resolveLines(data.items, data.overrides, month).filter((l) => !l.skipped && l.item.kind !== "pocket");

  const reviewed = inMonth.map((row): ReviewedRow => {
    const existing =
      row.kind === "expense"
        ? data.unexpected.some((u) => u.spent_on === row.date && u.amount_cents === row.cents)
        : data.oneOff.some((r) => r.received_on === row.date && r.amount_cents === row.cents);
    if (existing) return { row, selected: false, reason: "Déjà notée" };

    const label = normalizeStore(row.label);
    const sameSide = lines.filter((l) => (row.kind === "income" ? l.item.kind === "income" : l.item.kind !== "income"));
    const recurring = sameSide.find((l) => {
      const name = normalizeStore(l.item.label);
      return l.amount === row.cents || (name.length >= 3 && label.includes(name));
    });
    if (recurring) {
      const what = recurring.item.kind === "income" ? "ton revenu" : recurring.item.kind === "saving" ? "ce que tu mets de côté" : "ta dépense fixe";
      return { row, selected: false, reason: `Ressemble à ${what} « ${recurring.item.label} », déjà dans ton budget` };
    }
    return { row, selected: true, reason: null };
  });

  reviewed.sort((a, b) => b.row.date.localeCompare(a.row.date));
  return { rows: reviewed, otherMonths: rows.length - inMonth.length };
}
