import { redirect } from "next/navigation";

// Ancienne adresse : cet écran fait maintenant partie de « Mouvements ».
export default function Page() {
  redirect("/mouvements");
}
