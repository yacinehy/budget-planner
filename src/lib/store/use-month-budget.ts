"use client";

import { useMemo } from "react";
import { applySimulation, computeMonth, type BudgetData, type MonthBudget } from "@/lib/budget";
import { useBudget } from "./budget-store";

/** Données budgétaires où les envies cochées dans la simulation remplacent le plan enregistré. */
export function useSimulatedData(): BudgetData {
  const { data, picks } = useBudget();
  return useMemo(() => ({ ...data, wishes: applySimulation(data.wishes, picks) }), [data, picks]);
}

export function useMonthBudget(): { saved: MonthBudget; simulated: MonthBudget } {
  const { data, month } = useBudget();
  const simData = useSimulatedData();
  // Tant que le mois n'est pas connu (chargement), on calcule sur un mois neutre.
  const m = month || "2000-01";
  const saved = useMemo(() => computeMonth(data, m), [data, m]);
  const simulated = useMemo(() => computeMonth(simData, m), [simData, m]);
  return { saved, simulated };
}
