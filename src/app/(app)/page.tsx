import type { Metadata } from "next";
import { SimulationScreen } from "@/components/screens/simulation-screen";

export const metadata: Metadata = { title: "Simulation · Reste à vivre" };

export default function Page() {
  return <SimulationScreen />;
}
