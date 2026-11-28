import type { Metadata } from "next";
import { BudgetScreen } from "@/components/screens/budget-screen";

export const metadata: Metadata = { title: "Budget · Reste à vivre" };

// Données chargées dans le navigateur : rien à pré-rendre (voir layout.tsx).
export const instant = false;

export default function Page() {
  return <BudgetScreen />;
}
