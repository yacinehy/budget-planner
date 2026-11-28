import type { Metadata } from "next";
import { ScratchScreen } from "@/components/screens/scratch-screen";

export const metadata: Metadata = { title: "Calculette · Reste à vivre" };

// Données chargées dans le navigateur : rien à pré-rendre.
export const instant = false;

export default function Page() {
  return <ScratchScreen />;
}
