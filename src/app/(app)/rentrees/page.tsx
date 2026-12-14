import { redirect } from "next/navigation";

// Ancienne adresse : cet écran fait maintenant partie de « Dépenses ».
export default function Page() {
  redirect("/depenses");
}
