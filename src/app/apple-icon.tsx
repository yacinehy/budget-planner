import { drawAppIcon } from "@/lib/app-icon/draw";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Icône utilisée quand on ajoute le site à l'écran d'accueil d'un iPhone. */
export default async function AppleIcon() {
  return drawAppIcon(180);
}
