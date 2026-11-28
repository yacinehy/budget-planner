/**
 * Lecture d'un relevé bancaire exporté en CSV (Revolut, banques françaises…).
 * Tout est pur et testé : pas d'accès au DOM ni à la base ici.
 */

export interface StatementRow {
  /** Date ISO 'YYYY-MM-DD'. */
  date: string;
  label: string;
  /** Centimes, toujours positifs ; le sens est donné par `kind`. */
  cents: number;
  kind: "expense" | "income";
}

export interface ParsedStatement {
  rows: StatementRow[];
  /** Lignes qu'on n'a pas pu lire (date ou montant illisible) ou annulées par la banque. */
  skipped: number;
}

export class StatementError extends Error {}

// ───────────────────────── CSV ─────────────────────────

/** Devine le séparateur à partir de la première ligne. */
function detectDelimiter(firstLine: string): string {
  const counts = [";", ",", "\t"].map((d) => ({ d, n: splitLine(firstLine, d).length }));
  return counts.sort((a, b) => b.n - a.n)[0].d;
}

/** Découpe une ligne CSV en respectant les guillemets ("a;b" reste un seul champ, "" vaut "). */
function splitLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

export function parseCsv(text: string): string[][] {
  const lines = text
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim() !== "");
  if (lines.length === 0) return [];
  const delimiter = detectDelimiter(lines[0]);
  return lines.map((l) => splitLine(l, delimiter));
}

// ───────────────────────── Colonnes ─────────────────────────

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Première colonne dont l'en-tête correspond à l'un des noms, par ordre de préférence. */
function findColumn(headers: string[], names: string[]): number {
  const norm = headers.map(normalize);
  for (const name of names) {
    const i = norm.indexOf(name);
    if (i >= 0) return i;
  }
  for (const name of names) {
    const i = norm.findIndex((h) => h.startsWith(name));
    if (i >= 0) return i;
  }
  return -1;
}

interface Columns {
  date: number;
  label: number;
  amount: number;
  debit: number;
  credit: number;
  fee: number;
  state: number;
}

function detectColumns(headers: string[]): Columns {
  const cols: Columns = {
    date: findColumn(headers, ["completed date", "date operation", "date de l operation", "date", "started date", "date de valeur", "date valeur"]),
    label: findColumn(headers, ["description", "libelle", "libelle operation", "label", "intitule", "detail", "nature de l operation", "beneficiaire"]),
    amount: findColumn(headers, ["amount", "montant", "montant eur", "montant euros", "valeur"]),
    debit: findColumn(headers, ["debit", "debit euros", "debit eur"]),
    credit: findColumn(headers, ["credit", "credit euros", "credit eur"]),
    fee: findColumn(headers, ["fee", "frais"]),
    state: findColumn(headers, ["state", "statut", "etat"]),
  };
  if (cols.date < 0 || cols.label < 0 || (cols.amount < 0 && cols.debit < 0 && cols.credit < 0)) {
    throw new StatementError(
      "Colonnes introuvables : il faut au moins une date, un libellé et un montant (ou débit/crédit) dans la première ligne du fichier.",
    );
  }
  return cols;
}

// ───────────────────────── Valeurs ─────────────────────────

/** "2026-11-29 14:02:11", "29/11/2026", "29-11-26", "29.11.2026" → "2026-11-29". */
export function parseDate(value: string): string | null {
  const v = value.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/.exec(v);
  if (m) {
    const year = m[3].length === 2 ? `20${m[3]}` : m[3];
    const month = m[2].padStart(2, "0");
    const day = m[1].padStart(2, "0");
    if (Number(month) > 12 || Number(day) > 31) return null;
    return `${year}-${month}-${day}`;
  }
  return null;
}

/** "-12,50", "−1 234,56 €", "12.5", "+35" → centimes signés. Null si vide ou illisible. */
export function parseAmount(value: string): number | null {
  let v = value.replace(/[\s  €]|EUR/g, "").replace("−", "-");
  if (v === "") return null;
  // « 1.234,56 » (milliers à point) ou « 1,234.56 » : le dernier séparateur est la décimale.
  const lastComma = v.lastIndexOf(",");
  const lastDot = v.lastIndexOf(".");
  if (lastComma > lastDot) v = v.replace(/\./g, "").replace(",", ".");
  else v = v.replace(/,/g, "");
  if (!/^[+-]?\d+(\.\d+)?$/.test(v)) return null;
  return Math.round(Number(v) * 100);
}

const CANCELLED = new Set(["reverted", "declined", "failed", "annule", "refuse", "rejete"]);

// ───────────────────────── Relevé ─────────────────────────

/** Lit un relevé CSV : une ligne par opération, montant négatif = dépense, positif = rentrée. */
export function parseStatement(text: string): ParsedStatement {
  const table = parseCsv(text);
  if (table.length < 2) throw new StatementError("Le fichier est vide ou ne contient qu'une ligne.");
  const [headers, ...lines] = table;
  const cols = detectColumns(headers);

  const rows: StatementRow[] = [];
  let skipped = 0;
  for (const cells of lines) {
    const at = (i: number) => (i >= 0 ? (cells[i] ?? "") : "");
    if (CANCELLED.has(normalize(at(cols.state)))) {
      skipped++;
      continue;
    }
    const date = parseDate(at(cols.date));
    let signed: number | null;
    if (cols.amount >= 0) {
      signed = parseAmount(at(cols.amount));
    } else {
      // Débit et crédit séparés : le débit est parfois écrit en positif.
      const debit = parseAmount(at(cols.debit));
      const credit = parseAmount(at(cols.credit));
      signed = debit ? -Math.abs(debit) : credit ? Math.abs(credit) : null;
    }
    const fee = Math.abs(parseAmount(at(cols.fee)) ?? 0);
    if (!date || signed === null || signed === 0) {
      skipped++;
      continue;
    }
    // Les frais (Revolut) s'ajoutent au coût de l'opération.
    const net = signed - fee;
    rows.push({
      date,
      label: at(cols.label).replace(/\s+/g, " ").slice(0, 80) || "Sans libellé",
      cents: Math.abs(net),
      kind: net < 0 ? "expense" : "income",
    });
  }
  return { rows, skipped };
}
