import { redirect } from "next/navigation";

// Ancienne adresse : cet écran fait maintenant partie de « Envies ».
export default function Page() {
  redirect("/envies#bons");
}
