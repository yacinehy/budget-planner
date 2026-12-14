import type { Metadata } from "next";
import { ExpensesScreen } from "@/components/screens/expenses-screen";

export const metadata: Metadata = { title: "Dépenses · Reste à vivre" };

// Données chargées dans le navigateur : rien à pré-rendre (voir layout.tsx).
export const instant = false;

export default function Page() {
  return <ExpensesScreen />;
}
