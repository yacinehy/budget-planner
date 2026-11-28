import type { Cents } from "@/lib/budget";

export type EntryKind = "out" | "in";

export interface TapeEntry {
  id: string;
  kind: EntryKind;
  label: string;
  amount_cents: Cents;
}

export interface TapeLine {
  entry: TapeEntry;
  /** Montant signé : négatif pour une sortie. */
  signed: Cents;
  /** Ce qu'il reste une fois cette ligne passée. */
  balance: Cents;
}

export interface Tape {
  lines: TapeLine[];
  totalOut: Cents;
  totalIn: Cents;
  remaining: Cents;
}

export function signedAmount(entry: Pick<TapeEntry, "kind" | "amount_cents">): Cents {
  return entry.kind === "out" ? -entry.amount_cents : entry.amount_cents;
}

/** Déroule la bande : le solde après chaque ligne, dans l'ordre de saisie. */
export function buildTape(start: Cents, entries: TapeEntry[]): Tape {
  let balance = start;
  let totalOut = 0;
  let totalIn = 0;
  const lines = entries.map((entry) => {
    const signed = signedAmount(entry);
    balance += signed;
    if (entry.kind === "out") totalOut += entry.amount_cents;
    else totalIn += entry.amount_cents;
    return { entry, signed, balance };
  });
  return { lines, totalOut, totalIn, remaining: balance };
}

/** Part du départ qu'il reste, en %, ou null si on ne peut pas la calculer. */
export function leftShare(start: Cents, remaining: Cents): number | null {
  if (start <= 0 || remaining < 0) return null;
  return Math.round((remaining / start) * 100);
}

/** Première ligne qui fait passer le solde sous zéro, si elle existe. */
export function firstOverdraftLine(tape: Tape): TapeLine | null {
  return tape.lines.find((l) => l.balance < 0) ?? null;
}
