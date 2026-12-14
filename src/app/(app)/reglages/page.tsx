import type { Metadata } from "next";
import { SettingsScreen } from "@/components/screens/settings-screen";

export const metadata: Metadata = { title: "Réglages · Reste à vivre" };

// Données chargées dans le navigateur : rien à pré-rendre (voir layout.tsx).
export const instant = false;

export default function Page() {
  return <SettingsScreen />;
}
