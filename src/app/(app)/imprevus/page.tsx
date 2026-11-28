import type { Metadata } from "next";
import { UnexpectedScreen } from "@/components/screens/unexpected-screen";

export const metadata: Metadata = { title: "Imprévus · Reste à vivre" };

export default function Page() {
  return <UnexpectedScreen />;
}
