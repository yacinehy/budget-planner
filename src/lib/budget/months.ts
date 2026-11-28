import type { MonthKey } from "./types";

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function toMonthKey(year: number, monthIndex0: number): MonthKey {
  const d = new Date(Date.UTC(year, monthIndex0, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function parseMonth(key: MonthKey): { year: number; month0: number } {
  const m = MONTH_RE.exec(key);
  if (!m) throw new Error(`Mois invalide : ${key}`);
  return { year: Number(m[1]), month0: Number(m[2]) - 1 };
}

export function addMonths(key: MonthKey, delta: number): MonthKey {
  const { year, month0 } = parseMonth(key);
  return toMonthKey(year, month0 + delta);
}

/** Nombre de mois de `from` à `to` (positif si `to` est après). */
export function monthDiff(from: MonthKey, to: MonthKey): number {
  const a = parseMonth(from);
  const b = parseMonth(to);
  return (b.year - a.year) * 12 + (b.month0 - a.month0);
}

export function monthOfDate(isoDate: string): MonthKey {
  return isoDate.slice(0, 7);
}

function daysInMonth(key: MonthKey): number {
  const { year, month0 } = parseMonth(key);
  return new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
}

/** Jour de paie effectif d'un mois (une paie le 31 tombe le 30 en avril). */
function paydayIn(key: MonthKey, payday: number): number {
  return Math.min(payday, daysInMonth(key));
}

/**
 * Mois de budget d'une date. Sans jour de paie, c'est le mois calendaire ;
 * avec, tout ce qui arrive à partir du jour de paie compte pour le mois suivant.
 */
export function budgetMonthOf(isoDate: string, payday: number | null): MonthKey {
  const month = monthOfDate(isoDate);
  if (!payday) return month;
  return Number(isoDate.slice(8, 10)) >= paydayIn(month, payday) ? addMonths(month, 1) : month;
}

/** Premier et dernier jour du mois de budget, 'YYYY-MM-DD'. */
export function budgetPeriod(key: MonthKey, payday: number | null): { start: string; end: string } {
  if (!payday) return { start: firstDay(key), end: lastDay(key) };
  const prev = addMonths(key, -1);
  const start = `${prev}-${String(paydayIn(prev, payday)).padStart(2, "0")}`;
  const endDay = paydayIn(key, payday) - 1;
  const end = endDay >= 1 ? `${key}-${String(endDay).padStart(2, "0")}` : lastDay(prev);
  return { start, end };
}

/** Premier jour du mois, 'YYYY-MM-01'. */
export function firstDay(key: MonthKey): string {
  return `${key}-01`;
}

/** Dernier jour du mois, 'YYYY-MM-DD'. */
export function lastDay(key: MonthKey): string {
  const { year, month0 } = parseMonth(key);
  const d = new Date(Date.UTC(year, month0 + 1, 0));
  return d.toISOString().slice(0, 10);
}

export function isWithin(
  key: MonthKey,
  start: MonthKey,
  end: MonthKey | null,
): boolean {
  return key >= start && (end === null || key <= end);
}

const LONG = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const SHORT = new Intl.DateTimeFormat("fr-FR", {
  month: "short",
  timeZone: "UTC",
});

function toDate(key: MonthKey): Date {
  const { year, month0 } = parseMonth(key);
  return new Date(Date.UTC(year, month0, 1));
}

export function formatMonth(key: MonthKey): string {
  return LONG.format(toDate(key));
}

export function formatMonthShort(key: MonthKey): string {
  return SHORT.format(toDate(key)).replace(".", "");
}
