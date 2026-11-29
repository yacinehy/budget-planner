import { ImageResponse } from "next/og";

/** Bricolage Grotesque en gras, réduite aux deux caractères de l'icône (chargée une fois, à la génération). */
async function loadFont(): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch("https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@800&text=R.")).text();
    const url = /src: url\((.+?)\) format\('(?:opentype|truetype)'\)/.exec(css)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    // Sans réseau, l'icône garde la police par défaut plutôt que d'échouer.
    return null;
  }
}

/**
 * Icône de l'appli : un « R. » blanc sur le bleu d'accent, en plein cadre
 * (iOS et Android arrondissent eux-mêmes les coins).
 */
export async function drawAppIcon(size: number) {
  const font = await loadFont();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#2F54EB",
          color: "#FFFFFF",
          fontFamily: font ? "Bricolage" : undefined,
          fontSize: size * 0.6,
          fontWeight: 800,
          letterSpacing: -size * 0.03,
          paddingBottom: size * 0.04,
        }}
      >
        R<span style={{ color: "#B9C8FF" }}>.</span>
      </div>
    ),
    { width: size, height: size, fonts: font ? [{ name: "Bricolage", data: font, weight: 800, style: "normal" }] : undefined },
  );
}
