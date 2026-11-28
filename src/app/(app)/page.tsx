import type { Metadata } from "next";
import { DashboardScreen } from "@/components/screens/dashboard-screen";

export const metadata: Metadata = { title: "Accueil · Reste à vivre" };

// Données chargées dans le navigateur : rien à pré-rendre (voir layout.tsx).
export const instant = false;

export default function Page() {
  return <DashboardScreen />;
}
