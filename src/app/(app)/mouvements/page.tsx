import type { Metadata } from "next";
import { MovementsScreen } from "@/components/screens/movements-screen";

export const metadata: Metadata = { title: "Mouvements · Reste à vivre" };

// Données chargées dans le navigateur : rien à pré-rendre (voir layout.tsx).
export const instant = false;

export default function Page() {
  return <MovementsScreen />;
}
