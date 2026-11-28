"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  formatEuros,
  formatMonth,
  isWithin,
  resolveLine,
  type ItemKind,
  type MonthKey,
  type RecurringItem,
  type ResolvedLine,
} from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { ConfirmDelete, EmptyNote, MoneyField, MonthField, ScreenHeader, Segmented, TextField, useFlash } from "../ui";

const COPY: Record<ItemKind, { title: string; one: string; placeholder: string; empty: string }> = {
  income: {
    title: "Revenus",
    one: "revenu",
    placeholder: "Salaire, CAF, prime d'activité…",
    empty: "Ajoute ton premier revenu : salaire, CAF, prime d'activité.",
  },
  expense: {
    title: "Charges",
    one: "charge",
    placeholder: "Loyer, électricité, abonnements…",
    empty: "Ajoute tes charges fixes : loyer, énergie, téléphone, abonnements.",
  },
};

export function LinesScreen({ kind }: { kind: ItemKind }) {
  const { data, month } = useBudget();
  const copy = COPY[kind];
  const [flashId, flash] = useFlash();
  const [openId, setOpenId] = useState<string | null>(null);

  const { active, inactive, total } = useMemo(() => {
    const own = data.items.filter((i) => i.kind === kind);
    const lines = own
      .map((i) => resolveLine(i, data.overrides, month))
      .filter((l): l is ResolvedLine => l !== null);
    return {
      active: lines,
      inactive: own.filter((i) => !isWithin(month, i.start_month, i.end_month)),
      total: lines.filter((l) => !l.skipped).reduce((a, l) => a + l.amount, 0),
    };
  }, [data.items, data.overrides, kind, month]);

  return (
    <>
      <ScreenHeader kicker={formatMonth(month)} title={copy.title} total={total} totalLabel={`Total ${formatMonth(month)}`}>
        Chaque ligne a un montant habituel. Touche-la pour changer ce mois-ci seulement, ou à partir de ce mois.
      </ScreenHeader>

      <AddLineForm kind={kind} placeholder={copy.placeholder} onAdded={flash} />

      <section aria-label={`${copy.title} de ${formatMonth(month)}`} className="mt-10">
        {active.length === 0 ? (
          <EmptyNote>{copy.empty}</EmptyNote>
        ) : (
          <ul className="border-t-2 border-ink">
            {active.map((line) => (
              <LineRow
                key={line.item.id}
                line={line}
                month={month}
                open={openId === line.item.id}
                flash={flashId === line.item.id}
                onToggle={() => setOpenId((id) => (id === line.item.id ? null : line.item.id))}
              />
            ))}
          </ul>
        )}
      </section>

      {inactive.length > 0 && (
        <details className="mt-10">
          <summary className="cursor-pointer font-semibold">
            {inactive.length} {copy.one}
            {inactive.length > 1 ? "s" : ""} hors période en {formatMonth(month)}
          </summary>
          <ul className="mt-3 space-y-1 text-ink-soft">
            {inactive.map((i) => (
              <li key={i.id} className="flex justify-between gap-4">
                <span>
                  {i.label} <span className="text-sm">({periodLabel(i)})</span>
                </span>
                <span className="num text-lg">{formatEuros(i.amount_cents)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function periodLabel(i: RecurringItem): string {
  const from = `dès ${formatMonth(i.start_month)}`;
  return i.end_month ? `${from}, jusqu'à ${formatMonth(i.end_month)}` : from;
}

function AddLineForm({ kind, placeholder, onAdded }: { kind: ItemKind; placeholder: string; onAdded: (id: string) => void }) {
  const { insert, month } = useBudget();
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!label.trim() || amount === null) return;
    setBusy(true);
    const created = await insert("items", {
      kind,
      label: label.trim(),
      amount_cents: amount,
      start_month: month,
      end_month: null,
    });
    setBusy(false);
    if (created) {
      setLabel("");
      setAmount(null);
      onAdded(created.id);
    }
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-[1fr_8rem] items-end gap-x-4 gap-y-4 sm:grid-cols-[1fr_9rem_auto]">
      <TextField label={`Nouvelle ligne, dès ${formatMonth(month)}`} value={label} onChange={setLabel} placeholder={placeholder} />
      <MoneyField label="Par mois" value={amount} onChange={setAmount} />
      <button type="submit" className="btn col-span-2 sm:col-span-1" disabled={busy || !label.trim() || amount === null}>
        Ajouter
      </button>
    </form>
  );
}

const SOURCE_NOTE: Record<ResolvedLine["source"], (m: MonthKey) => string | null> = {
  default: () => null,
  month: () => "modifié ce mois-ci",
  onward: () => "nouveau montant",
};

function LineRow({
  line,
  month,
  open,
  flash,
  onToggle,
}: {
  line: ResolvedLine;
  month: MonthKey;
  open: boolean;
  flash: boolean;
  onToggle: () => void;
}) {
  const { item, amount, skipped, source } = line;
  const note = skipped ? "ignorée ce mois-ci" : SOURCE_NOTE[source](month);
  const panelId = `edit-${item.id}`;

  return (
    <li className={`border-b border-rule ${flash ? "just-added" : ""}`}>
      <button
        type="button"
        className="ledger-row w-full py-3.5 text-left"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="min-w-0">
          <span className={`block truncate text-lg font-semibold ${skipped ? "text-ink-soft line-through" : ""}`}>{item.label}</span>
          {note && <span className="eyebrow block text-note">{note}</span>}
        </span>
        <span className="leader" aria-hidden="true" />
        <span className="text-right">
          {source !== "default" && !skipped && (
            <span className="num mr-2 text-base text-ink-soft line-through">{formatEuros(item.amount_cents)}</span>
          )}
          <span className={`num text-2xl font-bold ${skipped ? "text-ink-soft line-through" : ""}`}>{formatEuros(skipped ? item.amount_cents : amount)}</span>
        </span>
      </button>
      {open && <LineEditor id={panelId} line={line} month={month} onDone={onToggle} />}
    </li>
  );
}

type Scope = "month" | "onward" | "default";

function LineEditor({ id, line, month, onDone }: { id: string; line: ResolvedLine; month: MonthKey; onDone: () => void }) {
  const { data, update, remove, setOverride } = useBudget();
  const { item } = line;
  const [amount, setAmount] = useState<number | null>(line.amount);
  const [scope, setScope] = useState<Scope>("month");
  const [label, setLabel] = useState(item.label);
  const [start, setStart] = useState(item.start_month);
  const [end, setEnd] = useState(item.end_month ?? "");

  const own = data.overrides.filter((o) => o.item_id === item.id);
  const monthOverride = own.find((o) => o.scope === "month" && o.month === month);
  const onwardHere = own.find((o) => o.scope === "onward" && o.month === month);
  const monthName = formatMonth(month);

  async function saveAmount(e: FormEvent) {
    e.preventDefault();
    if (amount === null) return;
    if (scope === "month") {
      await setOverride(item.id, month, "month", { amount_cents: amount, skipped: false });
    } else {
      // Un changement durable ne doit pas être masqué par une ancienne surcharge du mois.
      if (monthOverride) await setOverride(item.id, month, "month", null);
      if (scope === "onward") await setOverride(item.id, month, "onward", { amount_cents: amount, skipped: false });
      else await update("items", item.id, { amount_cents: amount });
    }
    onDone();
  }

  async function saveDetails(e: FormEvent) {
    e.preventDefault();
    if (!label.trim() || !start || (end && end < start)) return;
    await update("items", item.id, { label: label.trim(), start_month: start, end_month: end || null });
    onDone();
  }

  return (
    <div id={id} className="mb-5 border-l-4 border-note bg-paper-deep/60 px-4 py-5 sm:px-5">
      <form onSubmit={saveAmount} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[10rem_1fr] sm:items-end">
          <MoneyField label="Montant" value={amount} onChange={setAmount} autoFocus />
          <Segmented<Scope>
            legend="S'applique"
            value={scope}
            onChange={setScope}
            options={[
              { value: "month", label: `En ${monthName.split(" ")[0]} seulement` },
              { value: "onward", label: "À partir de ce mois" },
              { value: "default", label: "Toujours" },
            ]}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn" disabled={amount === null}>
            Enregistrer le montant
          </button>
          {line.skipped ? (
            <button type="button" className="btn btn-ghost" onClick={() => setOverride(item.id, month, "month", null).then(onDone)}>
              Réactiver ce mois-ci
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setOverride(item.id, month, "month", { amount_cents: null, skipped: true }).then(onDone)}
            >
              Ignorer ce mois-ci
            </button>
          )}
          {monthOverride && !monthOverride.skipped && (
            <button type="button" className="btn btn-ghost" onClick={() => setOverride(item.id, month, "month", null).then(onDone)}>
              Revenir au montant habituel
            </button>
          )}
          {onwardHere && (
            <button type="button" className="btn btn-ghost" onClick={() => setOverride(item.id, month, "onward", null).then(onDone)}>
              Annuler le changement de {monthName.split(" ")[0]}
            </button>
          )}
        </div>
        <p className="text-sm text-ink-soft">
          Montant habituel : <span className="num text-base font-bold">{formatEuros(item.amount_cents)}</span>
          {own.some((o) => o.scope === "onward") && " · des changements « à partir de » s'appliquent ensuite"}
        </p>
      </form>

      <form onSubmit={saveDetails} className="mt-6 space-y-4 border-t border-rule pt-5">
        <p className="eyebrow">Détails de la ligne</p>
        <div className="grid gap-4 @xl:grid-cols-3">
          <TextField label="Libellé" value={label} onChange={setLabel} />
          <MonthField label="Début" value={start} onChange={setStart} />
          <MonthField label="Fin (facultatif)" value={end} onChange={setEnd} required={false} min={start} />
        </div>
        {end && end < start && <p className="text-sm text-stamp-ink">La fin doit être après le début.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-ghost">
            Enregistrer les détails
          </button>
          <ConfirmDelete label="Supprimer la ligne" onConfirm={() => remove("items", item.id)} />
        </div>
      </form>
    </div>
  );
}
