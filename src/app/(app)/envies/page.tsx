import type { Metadata } from "next";
import { WishlistScreen } from "@/components/screens/wishlist-screen";

export const metadata: Metadata = { title: "Wishlist · Reste à vivre" };

export default function Page() {
  return <WishlistScreen />;
}
