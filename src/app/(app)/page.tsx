import type { Metadata } from "next";
import { SimulationScreen } from "@/components/screens/simulation-screen";

export const metadata: Metadata = { title: "Simulation · Reste à vivre" };

// Données chargées dans le navigateur : rien à pré-rendre (voir layout.tsx).
export const instant = false;

export default function Page() {
  return <SimulationScreen />;
}
