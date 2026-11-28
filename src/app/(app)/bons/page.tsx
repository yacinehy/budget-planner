import type { Metadata } from "next";
import { VouchersScreen } from "@/components/screens/vouchers-screen";

export const metadata: Metadata = { title: "Bons d'achat · Reste à vivre" };

export default function Page() {
  return <VouchersScreen />;
}
