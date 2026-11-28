import type { Metadata } from "next";
import { WishlistScreen } from "@/components/screens/wishlist-screen";

export const metadata: Metadata = { title: "Wishlist · Reste à vivre" };

// Données chargées dans le navigateur : rien à pré-rendre (voir layout.tsx).
export const instant = false;

export default function Page() {
  return <WishlistScreen />;
}
