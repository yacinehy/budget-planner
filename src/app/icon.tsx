import { drawAppIcon } from "@/lib/app-icon/draw";

export const contentType = "image/png";

/** Deux tailles : 192 px (onglets, Android) et 512 px (écran de lancement). */
export function generateImageMetadata() {
  return [192, 512].map((size) => ({ id: String(size), size: { width: size, height: size }, contentType }));
}

export default async function Icon({ id }: { id: Promise<string> }) {
  return drawAppIcon(Number(await id));
}
