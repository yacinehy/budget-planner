"use client";

import { useMemo } from "react";
import { computeMonth, type MonthBudget } from "@/lib/budget";
import { useBudget } from "./budget-store";

/** Le budget du mois affiché, avec le plan enregistré. */
export function useMonthBudget(): { saved: MonthBudget } {
  const { data, month } = useBudget();
  // Tant que le mois n'est pas connu (chargement), on calcule sur un mois neutre.
  const m = month || "2000-01";
  const saved = useMemo(() => computeMonth(data, m), [data, m]);
  return { saved };
}
