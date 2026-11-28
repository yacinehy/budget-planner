import type { MonthKey } from "./types";

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isMonthKey(value: string): value is MonthKey {
  return MONTH_RE.test(value);
}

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

export function currentMonth(now: Date = new Date()): MonthKey {
  return toMonthKey(now.getFullYear(), now.getMonth());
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
