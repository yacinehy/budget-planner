"use client";

import { useState, type FormEvent } from "react";
import { formatMonth, type StartingPoint } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { MoneyField, MonthField } from "./ui";

/**
 * Déclarer sa situation de départ : ce qu'il reste pour vivre jusqu'à la fin du mois en cours.
 * Ce mois-là part de ce montant ; les suivants se calculent normalement, avec le report.
 */
export function StartSetup({ initial, onDone, askSavings = false }: { initial?: StartingPoint | null; onDone?: () => void; askSavings?: boolean }) {
  const { thisMonth, today, setStart, insert } = useBudget();
  const [month, setMonth] = useState(initial?.month ?? thisMonth);
  const [amount, setAmount] = useState<number | null>(initial?.amountCents ?? null);
  const [saved, setSaved] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (amount === null || !month) return;
    setBusy(true);
    if (askSavings && saved !== null && saved > 0) await insert("savings", { noted_on: today, amount_cents: saved });
    await setStart({ month, date: initial && initial.month === month ? initial.date : today, amountCents: amount });
    setBusy(false);
    onDone?.();
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <MoneyField label={`Il me reste pour vivre jusqu'à la fin de ${formatMonth(month).split(" ")[0]}`} value={amount} onChange={setAmount} large autoFocus />
          <p className="mt-2 text-sm text-ink-soft">
            Ce qu&apos;il y a sur ton compte aujourd&apos;hui, moins ce qui doit encore partir ce mois-ci (loyer, abonnements pas encore prélevés…).
          </p>
        </div>
        <MonthField label="Mois de budget en cours" value={month} onChange={setMonth} />
        {askSavings && (
          <div>
            <MoneyField label="J'ai déjà de côté (facultatif)" value={saved} onChange={setSaved} required={false} />
          </div>
        )}
      </div>
      <p className="text-sm text-ink-soft">
        Tes revenus, charges et virements de {formatMonth(month)} sont considérés comme déjà passés : ce mois-ci part de ce montant, moins les dépenses
        que tu noteras à partir d&apos;aujourd&apos;hui. Les mois suivants se calculent normalement, et ce qui restera s&apos;y ajoutera.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn" disabled={busy || amount === null || !month}>
          {initial ? "Enregistrer" : "Commencer avec cette situation"}
        </button>
        {onDone && initial && (
          <button type="button" className="btn btn-ghost" onClick={onDone}>
            Annuler
          </button>
        )}
      </div>
    </form>
  );
}
