import type { MetadataRoute } from "next";

/** Permet d'installer le site comme une appli : il s'ouvre en plein écran, sans barre de navigateur. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Reste à vivre",
    short_name: "Reste à vivre",
    description: "Ce qu'il me reste ce mois-ci, après revenus, charges, dépenses, épargne et envies.",
    lang: "fr",
    start_url: "/",
    display: "standalone",
    background_color: "#EEF2F8",
    theme_color: "#EEF2F8",
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png" },
    ],
  };
}
