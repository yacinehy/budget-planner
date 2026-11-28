import type { Cents } from "./types";

const fmt = (digits: number, currency: boolean) =>
  new Intl.NumberFormat("fr-FR", {
    ...(currency ? { style: "currency", currency: "EUR" } : {}),
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

const EUR = { round: fmt(0, true), exact: fmt(2, true) };
const NUM = { round: fmt(0, false), exact: fmt(2, false) };
const pick = (f: typeof EUR, cents: Cents) => (cents % 100 === 0 ? f.round : f.exact);

/** Les polices d'affichage n'ont pas toutes l'espace fine insécable (U+202F) : on la remplace. */
const nbsp = (s: string) => s.replace(/\u202f/g, "\u00a0");

/** 123456 → "1 234,56 €", 2990 → "29,90 €", 12300 → "123 €". */
export function formatEuros(cents: Cents): string {
  return nbsp(pick(EUR, cents).format(cents / 100));
}

/** 123456 → "1 234,56" (sans symbole). */
export function formatAmount(cents: Cents): string {
  return nbsp(pick(NUM, cents).format(cents / 100));
}

/**
 * Convertit une saisie utilisateur en centimes.
 * Accepte "12", "12,5", "12.50", "1 234,56", "1234 €". Renvoie null si illisible.
 */
export function parseEuros(input: string): Cents | null {
  const cleaned = input
    .replace(/[\s  €]/g, "")
    .replace(",", ".");
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

/** Centimes → valeur pour un champ de saisie ("12,5" → "12,50"). */
export function centsToInput(cents: Cents): string {
  if (cents % 100 === 0) return String(cents / 100);
  return (cents / 100).toFixed(2).replace(".", ",");
}
