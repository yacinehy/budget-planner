import type { Metadata } from "next";
import { EnviesScreen } from "@/components/screens/envies-screen";

export const metadata: Metadata = { title: "Envies · Reste à vivre" };

// Données chargées dans le navigateur : rien à pré-rendre (voir layout.tsx).
export const instant = false;

export default function Page() {
  return <EnviesScreen />;
}
