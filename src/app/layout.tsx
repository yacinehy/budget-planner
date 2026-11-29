import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin", "latin-ext"],
  weight: "variable",
  axes: ["opsz", "wdth"],
});

const body = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin", "latin-ext"],
  weight: "variable",
});

export const metadata: Metadata = {
  title: "Reste à vivre",
  description: "Ce qu'il me reste ce mois-ci, après revenus, charges, imprévus et envies.",
  // Ajouté à l'écran d'accueil d'un iPhone, le site s'ouvre en plein écran.
  appleWebApp: { capable: true, title: "Reste à vivre", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#EEF2F8",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
