import { redirect } from "next/navigation";

// Ancienne adresse : cet écran fait maintenant partie de « Budget ».
export default function Page() {
  redirect("/budget#pockets");
}
