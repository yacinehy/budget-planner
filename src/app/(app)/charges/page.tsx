import type { Metadata } from "next";
import { LinesScreen } from "@/components/screens/lines-screen";

export const metadata: Metadata = { title: "Charges · Reste à vivre" };

// Données chargées dans le navigateur : rien à pré-rendre (voir layout.tsx).
export const instant = false;

export default function Page() {
  return <LinesScreen kind="expense" />;
}
