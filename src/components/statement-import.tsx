"use client";

import { useRef, useState } from "react";
import { formatEuros, formatMonth } from "@/lib/budget";
import { reviewStatement, type ReviewedRow } from "@/lib/import/review";
import { parseStatement, StatementError } from "@/lib/import/statement";
import { useBudget } from "@/lib/store/budget-store";
import { formatDay } from "./spend";

type State =
  | { step: "idle" }
  | { step: "preview"; file: string; rows: ReviewedRow[]; otherMonths: number; skipped: number }
  | { step: "done"; added: number };

/** Les banques françaises exportent souvent en Windows-1252 : on essaie l'UTF-8 d'abord. */
async function readText(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/**
 * Import d'un relevé bancaire CSV : on lit le fichier dans le navigateur, on montre les lignes du mois
 * (doublons et charges déjà prévues décochés), et seules les lignes cochées sont ajoutées.
 */
export function StatementImport() {
  const { data, month, insertMany } = useBudget();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ step: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const monthName = formatMonth(month).split(" ")[0];

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const { rows, skipped } = parseStatement(await readText(file));
      const review = reviewStatement(rows, data, month);
      setState({ step: "preview", file: file.name, rows: review.rows, otherMonths: review.otherMonths, skipped });
    } catch (e) {
      setError(e instanceof StatementError ? e.message : "Fichier illisible. Exporte ton relevé au format CSV depuis ta banque.");
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  function toggle(i: number) {
    if (state.step !== "preview") return;
    setState({ ...state, rows: state.rows.map((r, j) => (j === i ? { ...r, selected: !r.selected } : r)) });
  }

  async function confirm() {
    if (state.step !== "preview") return;
    const picked = state.rows.filter((r) => r.selected).map((r) => r.row);
    setBusy(true);
    const expenses = await insertMany(
      "unexpected",
      picked.filter((r) => r.kind === "expense").map((r) => ({ spent_on: r.date, label: r.label, amount_cents: r.cents, category: "import" })),
    );
    const incomes = await insertMany(
      "oneOff",
      picked.filter((r) => r.kind === "income").map((r) => ({ received_on: r.date, label: r.label, amount_cents: r.cents })),
    );
    setBusy(false);
    setState({ step: "done", added: expenses + incomes });
  }

  const picker = (
    <input ref={input} type="file" accept=".csv,text/csv,.txt" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => onFile(e.target.files?.[0])} />
  );

  if (state.step !== "preview") {
    return (
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-5">
        {picker}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => input.current?.click()}>
          Importer un relevé CSV
        </button>
        <p className="text-sm text-ink-soft">
          {state.step === "done"
            ? `${state.added} ligne${state.added > 1 ? "s" : ""} ajoutée${state.added > 1 ? "s" : ""} à ${monthName}.`
            : "Exporte tes opérations depuis ta banque (Revolut : Relevé › Excel/CSV) et ajoute-les d'un coup."}
        </p>
        {error && (
          <p role="alert" className="w-full rounded-xl bg-loss-soft px-4 py-3 text-sm font-semibold text-loss">
            {error}
          </p>
        )}
      </div>
    );
  }

  const selected = state.rows.filter((r) => r.selected);
  const out = selected.filter((r) => r.row.kind === "expense").reduce((a, r) => a + r.row.cents, 0);
  const inc = selected.filter((r) => r.row.kind === "income").reduce((a, r) => a + r.row.cents, 0);

  return (
    <section className="editor mt-6" aria-label="Aperçu de l'import">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{state.file}</h3>
        <p className="text-sm text-ink-soft">
          {state.rows.length} opération{state.rows.length > 1 ? "s" : ""} en {monthName}
          {state.otherMonths > 0 && `, ${state.otherMonths} d'autres mois laissée${state.otherMonths > 1 ? "s" : ""} de côté`}
          {state.skipped > 0 && `, ${state.skipped} annulée${state.skipped > 1 ? "s" : ""} ou illisible${state.skipped > 1 ? "s" : ""}`}
        </p>
      </div>
      <p className="mt-1 text-sm text-ink-soft">Décoche ce qui ne doit pas compter, comme un virement entre tes propres comptes.</p>

      {state.rows.length === 0 ? (
        <p className="mt-4 text-ink-soft">Aucune opération de {monthName} dans ce fichier. Change de mois en haut, puis réimporte.</p>
      ) : (
        <ul className="mt-3 max-h-[28rem] divide-y divide-line overflow-y-auto rounded-xl bg-card px-3">
          {state.rows.map((r, i) => {
            const id = `import-${i}`;
            return (
              <li key={id} className="flex items-center gap-3 py-2.5">
                <input id={id} type="checkbox" className="pick" checked={r.selected} onChange={() => toggle(i)} />
                <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
                  <span className="block truncate font-medium">{r.row.label}</span>
                  <span className="text-sm text-ink-soft">
                    {formatDay(r.row.date)}
                    {r.reason && <span className="text-warn"> · {r.reason}</span>}
                  </span>
                </label>
                <span className={`num font-semibold ${r.row.kind === "income" ? "text-gain" : ""} ${r.selected ? "" : "opacity-50"}`}>
                  {r.row.kind === "income" ? "+" : "−"}
                  {formatEuros(r.row.cents)}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-sm min-h-10" disabled={busy || selected.length === 0} onClick={confirm}>
          {busy ? "Ajout…" : `Ajouter ${selected.length} ligne${selected.length > 1 ? "s" : ""}`}
        </button>
        <button type="button" className="btn btn-ghost btn-sm min-h-10" disabled={busy} onClick={() => setState({ step: "idle" })}>
          Annuler
        </button>
        {selected.length > 0 && (
          <p className="text-sm text-ink-soft">
            −{formatEuros(out)} de dépenses{inc > 0 && `, +${formatEuros(inc)} de rentrées`}
          </p>
        )}
      </div>
    </section>
  );
}
