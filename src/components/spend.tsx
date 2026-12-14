"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { budgetPeriod, expensesIn, formatEuros, oneOffIn, type MonthKey } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { ConfirmDelete, MoneyField, Segmented, TextField } from "./ui";

/** Un mouvement du mois : une dépense notée ou une rentrée ponctuelle. */
export type MovementKind = "expense" | "income";

export interface Movement {
  id: string;
  kind: MovementKind;
  label: string;
  cents: number;
  /** Date ISO 'YYYY-MM-DD'. */
  date: string;
}

const KIND_OPTIONS: { value: MovementKind; label: string }[] = [
  { value: "expense", label: "Dépense" },
  { value: "income", label: "Argent en plus" },
];

const COPY: Record<MovementKind, { placeholder: string; submit: string }> = {
  expense: { placeholder: "Courses, resto, essence…", submit: "Noter la dépense" },
  income: { placeholder: "Remboursement, vente, cadeau…", submit: "Noter cet argent" },
};

/** Dépenses et rentrées du mois, de la plus récente à la plus ancienne. */
export function useMovements(month: MonthKey): Movement[] {
  const { data } = useBudget();
  return useMemo(() => {
    const out: Movement[] = expensesIn(data, month).map((e) => ({
      id: e.id,
      kind: "expense",
      label: e.label,
      cents: e.amount_cents,
      date: e.spent_on,
    }));
    const inc: Movement[] = oneOffIn(data, month).map((r) => ({
      id: r.id,
      kind: "income",
      label: r.label,
      cents: r.amount_cents,
      date: r.received_on,
    }));
    // Mois de départ : ce qui précède la déclaration est déjà compris dans le montant de départ.
    const start = data.start?.month === month ? data.start.date : null;
    return [...out, ...inc]
      .filter((m) => !start || m.date >= start)
      .sort((a, b) => b.date.localeCompare(a.date) || a.label.localeCompare(b.label));
  }, [data, month]);
}

const DAY = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
export const formatDay = (iso: string) => {
  const s = DAY.format(new Date(`${iso}T00:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Montant signé : « +24,50 € » en vert pour une rentrée, « −12 € » pour une dépense. */
function SignedAmount({ kind, cents, className = "" }: { kind: MovementKind; cents: number; className?: string }) {
  return (
    <span className={`num font-semibold ${kind === "income" ? "text-gain" : ""} ${className}`}>
      {kind === "income" ? "+" : "−"}
      {formatEuros(cents)}
    </span>
  );
}

/** Une ligne de mouvement ; un appui fait apparaître la suppression. */
export function MovementRow({ movement, flash = false, showDate = false }: { movement: Movement; flash?: boolean; showDate?: boolean }) {
  const { remove } = useBudget();
  const [open, setOpen] = useState(false);
  const panelId = `mvt-${movement.id}`;

  return (
    <li className={`rounded-xl ${flash ? "just-added" : ""}`}>
      <button type="button" className="row-button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((o) => !o)}>
        <span className="min-w-0">
          <span className="block truncate font-medium">{movement.label}</span>
          <span className="text-sm text-ink-soft">
            {movement.kind === "income" ? "Argent en plus" : "Dépense"}
            {showDate && <> · {formatDay(movement.date)}</>}
          </span>
        </span>
        <SignedAmount kind={movement.kind} cents={movement.cents} className="text-lg" />
      </button>
      {open && (
        <div id={panelId} className="mb-2 flex flex-wrap items-center gap-2 pl-0">
          <ConfirmDelete
            label={movement.kind === "income" ? "Supprimer" : "Supprimer la dépense"}
            onConfirm={() => remove(movement.kind === "income" ? "oneOff" : "unexpected", movement.id)}
          />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
            Annuler
          </button>
        </div>
      )}
    </li>
  );
}

/**
 * Saisie d'un mouvement : dépense ou rentrée, un libellé, un montant.
 * La date vaut aujourd'hui (ou un jour du mois affiché) et se change si besoin.
 */
export function MovementForm({
  initialKind = "expense",
  autoFocus = false,
  onAdded,
  layout = "wide",
}: {
  initialKind?: MovementKind;
  autoFocus?: boolean;
  onAdded?: (id: string, kind: MovementKind) => void;
  layout?: "wide" | "stacked";
}) {
  const { month, today, thisMonth, data, insert } = useBudget();
  const [kind, setKind] = useState<MovementKind>(initialKind);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Aujourd'hui si on regarde le mois en cours, sinon le dernier (mois passé) ou le premier jour (mois à venir) du mois de budget.
  const period = budgetPeriod(month, data.payday);
  const defaultDate = thisMonth === month ? today : month < thisMonth ? period.end : period.start;
  const day = date ?? defaultDate;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!label.trim() || !amount) return;
    setBusy(true);
    const created =
      kind === "expense"
        ? await insert("unexpected", { label: label.trim(), amount_cents: amount, spent_on: day, category: "autre" })
        : await insert("oneOff", { label: label.trim(), amount_cents: amount, received_on: day });
    setBusy(false);
    if (created) {
      setLabel("");
      setAmount(null);
      onAdded?.(created.id, kind);
      formRef.current?.querySelector<HTMLInputElement>("input[type=text], input:not([type])")?.focus();
    }
  }

  const grid =
    layout === "wide" ? "grid grid-cols-2 gap-4 @2xl:grid-cols-[1fr_9rem_10.5rem_auto] @2xl:items-end" : "grid grid-cols-2 gap-4";
  const full = layout === "wide" ? "col-span-2 @2xl:col-span-1" : "col-span-2";

  return (
    <form ref={formRef} onSubmit={submit} className="@container space-y-4">
      <Segmented<MovementKind> legend="Dépense ou argent en plus" hideLegend value={kind} onChange={setKind} options={KIND_OPTIONS} />
      <div className={grid}>
        <div className={full}>
          <TextField label="Quoi ?" value={label} onChange={setLabel} placeholder={COPY[kind].placeholder} autoFocus={autoFocus} />
        </div>
        <MoneyField label="Combien ?" value={amount} onChange={setAmount} />
        <div className="min-w-0">
          <label htmlFor={`${kind}-date`} className="label">
            Date
          </label>
          <input id={`${kind}-date`} type="date" className="field" value={day} required onChange={(e) => setDate(e.target.value || null)} />
        </div>
        <button type="submit" className={`btn ${full}`} disabled={busy || !label.trim() || !amount}>
          {COPY[kind].submit}
        </button>
      </div>
    </form>
  );
}
