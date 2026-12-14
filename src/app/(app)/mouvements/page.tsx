import { redirect } from "next/navigation";

// Ancienne adresse : l'onglet s'appelle maintenant « Dépenses ».
export default function Page() {
  redirect("/depenses");
}
