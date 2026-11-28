import type { Metadata } from "next";
import { UnexpectedScreen } from "@/components/screens/unexpected-screen";

export const metadata: Metadata = { title: "Imprévus · Reste à vivre" };

// Données chargées dans le navigateur : rien à pré-rendre (voir layout.tsx).
export const instant = false;

export default function Page() {
  return <UnexpectedScreen />;
}
