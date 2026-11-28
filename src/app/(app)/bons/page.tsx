import type { Metadata } from "next";
import { VouchersScreen } from "@/components/screens/vouchers-screen";

export const metadata: Metadata = { title: "Bons d'achat · Reste à vivre" };

// Données chargées dans le navigateur : rien à pré-rendre (voir layout.tsx).
export const instant = false;

export default function Page() {
  return <VouchersScreen />;
}
