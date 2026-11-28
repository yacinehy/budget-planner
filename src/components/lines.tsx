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
import { ConfirmDelete, EmptyNote, MoneyField, MonthField, Segmented, TextField, useFlash } from "./ui";

/** Lignes qui reviennent chaque mois (les pockets, qui ne valent qu'un mois, ont leur propre liste). */
type LineKind = Exclude<ItemKind, "pocket">;

const COPY: Record<LineKind, { add: string; one: string; placeholder: string; empty: string }> = {
  income: {
    add: "Ajouter un revenu",
    one: "revenu",
    placeholder: "Salaire, CAF, prime d'activité…",
    empty: "Ajoute ton premier revenu : salaire, CAF, prime d'activité.",
  },
  expense: {
    add: "Ajouter une charge",
    one: "charge",
    placeholder: "Loyer, électricité, abonnements…",
    empty: "Ajoute tes charges fixes : loyer, énergie, téléphone, abonnements.",
  },
  saving: {
    add: "Ajouter un virement",
    one: "virement",
    placeholder: "Livret A, PEL, épargne voyage…",
    empty: "Aucun virement prévu. Ajoute ce que tu mets de côté chaque mois : il sort de ton reste à vivre et fait monter la courbe.",
  },
};

/** Lignes du type `kind` pour le mois affiché : actives (avec leur montant du mois) et hors période. */
export function useLines(kind: LineKind) {
  const { data, month } = useBudget();
  return useMemo(() => {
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
}

/** Liste éditable du mois, puis l'ajout (replié tant qu'on n'en a pas besoin) et les lignes hors période. */
export function LinesSection({ kind }: { kind: LineKind }) {
  const { month } = useBudget();
  const copy = COPY[kind];
  const [flashId, flash] = useFlash();
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const { active, inactive } = useLines(kind);

  return (
    <>
      {active.length === 0 ? (
        !adding && <EmptyNote>{copy.empty}</EmptyNote>
      ) : (
        <ul>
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

      <div className="mt-4">
        {adding ? (
          <AddLineForm
            kind={kind}
            placeholder={copy.placeholder}
            onCancel={() => setAdding(false)}
            onAdded={(id) => {
              flash(id);
              setAdding(false);
            }}
          />
        ) : (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdding(true)}>
            + {copy.add}
          </button>
        )}
      </div>

      {inactive.length > 0 && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-ink-soft">
            {inactive.length} {copy.one}
            {inactive.length > 1 ? "s" : ""} hors période en {formatMonth(month)}
          </summary>
          <ul className="mt-2 space-y-1 text-ink-soft">
            {inactive.map((i) => (
              <li key={i.id} className="flex justify-between gap-4">
                <span>
                  {i.label} <span>({periodLabel(i)})</span>
                </span>
                <span className="num">{formatEuros(i.amount_cents)}</span>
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

function AddLineForm({
  kind,
  placeholder,
  onAdded,
  onCancel,
}: {
  kind: LineKind;
  placeholder: string;
  onAdded: (id: string) => void;
  onCancel: () => void;
}) {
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
    if (created) onAdded(created.id);
  }

  return (
    <form onSubmit={submit} className="editor grid gap-4 sm:grid-cols-[1fr_9rem]">
      <TextField label="Nom" value={label} onChange={setLabel} placeholder={placeholder} autoFocus />
      <MoneyField label="Par mois" value={amount} onChange={setAmount} />
      <p className="text-sm text-ink-soft sm:col-span-2">Compté chaque mois à partir de {formatMonth(month)}.</p>
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" className="btn btn-sm min-h-10" disabled={busy || !label.trim() || amount === null}>
          Ajouter
        </button>
        <button type="button" className="btn btn-ghost btn-sm min-h-10" onClick={onCancel}>
          Annuler
        </button>
      </div>
    </form>
  );
}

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
  const note = skipped ? "Ignorée ce mois-ci" : source === "month" ? "Modifiée ce mois-ci" : source === "onward" ? "Nouveau montant" : null;
  const panelId = `edit-${item.id}`;

  return (
    <li className={`rounded-xl ${flash ? "just-added" : ""}`}>
      <button type="button" className="row-button" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
        <span className="min-w-0">
          <span className={`block truncate font-medium ${skipped ? "text-ink-soft line-through" : ""}`}>{item.label}</span>
          {note && (
            <span className="chip mt-1" data-tone="accent">
              {note}
            </span>
          )}
        </span>
        <span className="text-right">
          {source !== "default" && !skipped && <span className="num mr-2 text-sm text-ink-soft line-through">{formatEuros(item.amount_cents)}</span>}
          <span className={`num text-lg font-semibold ${skipped ? "text-ink-soft line-through" : ""}`}>{formatEuros(skipped ? item.amount_cents : amount)}</span>
        </span>
      </button>
      {open && <LineEditor id={panelId} line={line} month={month} onDone={onToggle} />}
    </li>
  );
}

type Scope = "month" | "onward" | "default";

/** Changer le montant (ce mois-ci, à partir de ce mois, ou toujours), ignorer un mois, renommer, supprimer. */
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
  const monthName = formatMonth(month).split(" ")[0];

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
    <div id={id} className="editor mb-3 mt-1">
      <form onSubmit={saveAmount} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[9rem_1fr] sm:items-end">
          <MoneyField label="Montant" value={amount} onChange={setAmount} autoFocus />
          <Segmented<Scope>
            legend="S'applique"
            value={scope}
            onChange={setScope}
            options={[
              { value: "month", label: `En ${monthName} seulement` },
              { value: "onward", label: "À partir de ce mois" },
              { value: "default", label: "Toujours" },
            ]}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-sm min-h-10" disabled={amount === null}>
            Enregistrer le montant
          </button>
          {line.skipped ? (
            <button type="button" className="btn btn-ghost btn-sm min-h-10" onClick={() => setOverride(item.id, month, "month", null).then(onDone)}>
              Réactiver ce mois-ci
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-ghost btn-sm min-h-10"
              onClick={() => setOverride(item.id, month, "month", { amount_cents: null, skipped: true }).then(onDone)}
            >
              Ignorer en {monthName}
            </button>
          )}
          {monthOverride && !monthOverride.skipped && (
            <button type="button" className="btn btn-ghost btn-sm min-h-10" onClick={() => setOverride(item.id, month, "month", null).then(onDone)}>
              Revenir au montant habituel
            </button>
          )}
          {onwardHere && (
            <button type="button" className="btn btn-ghost btn-sm min-h-10" onClick={() => setOverride(item.id, month, "onward", null).then(onDone)}>
              Annuler le changement de {monthName}
            </button>
          )}
        </div>
        <p className="text-sm text-ink-soft">
          Montant habituel : <span className="num font-semibold text-ink">{formatEuros(item.amount_cents)}</span>
          {own.some((o) => o.scope === "onward") && " · un nouveau montant s'applique à partir d'un mois"}
        </p>
      </form>

      <details className="mt-4 border-t border-line pt-3">
        <summary className="cursor-pointer text-sm font-semibold text-ink-soft">Renommer, dates, supprimer</summary>
        <form onSubmit={saveDetails} className="mt-3 space-y-4">
          <div className="grid gap-4 @xl:grid-cols-3">
            <TextField label="Nom" value={label} onChange={setLabel} />
            <MonthField label="Début" value={start} onChange={setStart} />
            <MonthField label="Fin (facultatif)" value={end} onChange={setEnd} required={false} min={start} />
          </div>
          {end && end < start && <p className="text-sm text-loss">La fin doit être après le début.</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-ghost btn-sm min-h-10">
              Enregistrer
            </button>
            <ConfirmDelete label="Supprimer la ligne" onConfirm={() => remove("items", item.id)} />
          </div>
        </form>
      </details>
    </div>
  );
}
