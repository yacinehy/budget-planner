import type { Metadata } from "next";
import { LinesScreen } from "@/components/screens/lines-screen";

export const metadata: Metadata = { title: "Revenus · Reste à vivre" };

export default function Page() {
  return <LinesScreen kind="income" />;
}
