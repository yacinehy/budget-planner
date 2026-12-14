"use client";

import { useState, type FormEvent } from "react";
import { formatMonth, type StartingPoint } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { MoneyField, MonthField } from "./ui";

/** Corriger son point de départ : ce qu'il restait pour vivre jusqu'à la fin du premier mois. */
export function StartSetup({ initial, onDone }: { initial: StartingPoint | null; onDone: () => void }) {
  const { thisMonth, today, setStart } = useBudget();
  const [month, setMonth] = useState(initial?.month ?? thisMonth);
  const [amount, setAmount] = useState<number | null>(initial?.amountCents ?? null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (amount === null || !month) return;
    setBusy(true);
    await setStart({ month, date: initial && initial.month === month ? initial.date : today, amountCents: amount });
    setBusy(false);
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <MoneyField label={`Il te restait pour finir ${formatMonth(month).split(" ")[0]}`} value={amount} onChange={setAmount} autoFocus />
        <MonthField label="Premier mois" value={month} onChange={setMonth} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-sm min-h-10" disabled={busy || amount === null || !month}>
          Enregistrer
        </button>
        <button type="button" className="btn btn-ghost btn-sm min-h-10" onClick={onDone}>
          Annuler
        </button>
      </div>
    </form>
  );
}
