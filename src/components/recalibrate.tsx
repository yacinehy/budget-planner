"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { budgetPeriod, computeMonth, formatEuros, leftToSpend, openingForTarget, type Cents } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { MoneyField } from "./ui";

const DAY = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
const longDay = (iso: string) => DAY.format(new Date(`${iso}T00:00:00Z`));

type Mode = "direct" | "bank";

/**
 * Dire combien il reste, sans tout noter : l'appli repart de ce montant, à aujourd'hui,
 * et prévoit les mois suivants à partir de là.
 */
export function RecalibrateForm({ onDone }: { onDone: () => void }) {
  const { data, thisMonth, today, setStart } = useBudget();
  const month = computeMonth(data, thisMonth);
  const current = leftToSpend(month);
  const end = budgetPeriod(thisMonth, data.payday).end;

  const [mode, setMode] = useState<Mode>("direct");
  const [direct, setDirect] = useState<Cents | null>(null);
  const [balance, setBalance] = useState<Cents | null>(null);
  const [unpaid, setUnpaid] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // À l'ouverture et à chaque changement de mode, le curseur va dans le champ du montant.
  useEffect(() => {
    formRef.current?.querySelector<HTMLInputElement>("input[inputmode=decimal]")?.focus();
  }, [mode]);

  // Ce qui part du compte chaque mois et qu'on peut cocher « pas encore passé ».
  const lines = month.lines.filter((l) => !l.skipped && l.item.kind !== "income" && l.item.kind !== "pocket" && l.amount > 0);
  const stillToPay = lines.filter((l) => unpaid.has(l.item.id)).reduce((a, l) => a + l.amount, 0);
  // Enveloppes et achats prévus sont déjà mis à part dans « ce qu'il te reste » : on les retire aussi du solde.
  const setAside = month.pocketsAllocated;
  const planned = Math.max(0, month.wishes - month.vouchers);

  const target = mode === "direct" ? direct : balance === null ? null : balance - stillToPay - setAside - planned;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (target === null) return;
    setBusy(true);
    await setStart({ month: thisMonth, date: today, amountCents: openingForTarget(data, thisMonth, today, target) });
    setBusy(false);
    onDone();
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-5">
      <p className="text-ink-soft">Pas envie de tout noter ? Dis juste combien il te reste : l&apos;appli repart de là et prévoit les mois suivants.</p>

      {mode === "direct" ? (
        <div>
          <MoneyField label={`Il me reste à dépenser jusqu'au ${longDay(end)}`} value={direct} onChange={setDirect} large />
          <p className="mt-2 text-sm text-ink-soft">Ce que tu as sur ton compte, moins ce qui doit encore partir d&apos;ici là.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <MoneyField label="Sur mon compte aujourd'hui" value={balance} onChange={setBalance} large />
          {lines.length > 0 && (
            <fieldset>
              <legend className="label">Qu&apos;est-ce qui n&apos;est pas encore parti ce mois-ci ?</legend>
              <ul className="mt-1 space-y-0.5">
                {lines.map((l) => (
                  <li key={l.item.id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-mist">
                      <input
                        type="checkbox"
                        className="pick"
                        checked={unpaid.has(l.item.id)}
                        onChange={(e) => {
                          const next = new Set(unpaid);
                          if (e.target.checked) next.add(l.item.id);
                          else next.delete(l.item.id);
                          setUnpaid(next);
                        }}
                      />
                      <span className="flex-1">{l.item.label}</span>
                      <span className="num font-semibold">{formatEuros(l.amount)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}
          {(setAside > 0 || planned > 0) && (
            <p className="text-sm text-ink-soft">
              On retire aussi ce que tu as déjà mis de côté ce mois-ci
              {setAside > 0 && ` (enveloppes : ${formatEuros(setAside)})`}
              {planned > 0 && ` et tes achats prévus (${formatEuros(planned)})`}.
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        className="link text-sm"
        onClick={() => {
          setMode(mode === "direct" ? "bank" : "direct");
        }}
      >
        {mode === "direct" ? "Je préfère partir de mon solde bancaire" : "Je connais déjà mon montant"}
      </button>

      <p role="status" className="rounded-xl bg-mist px-4 py-3 text-sm">
        {target === null ? (
          <>
            Aujourd&apos;hui, l&apos;appli affiche <strong className="num">{formatEuros(current)}</strong>.
          </>
        ) : (
          <>
            Ton montant passe de <strong className="num">{formatEuros(current)}</strong> à <strong className="num text-accent-ink">{formatEuros(target)}</strong>.
          </>
        )}
      </p>

      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn" disabled={busy || target === null}>
          {busy ? "Un instant…" : "Mettre à jour"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onDone} disabled={busy}>
          Annuler
        </button>
      </div>
    </form>
  );
}

/** La même chose dans une fenêtre, ouvrable depuis l'accueil, les dépenses et les réglages. */
export function RecalibrateSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className="sheet" aria-labelledby="recalage-titre" onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="max-h-[85dvh] overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
        <h2 id="recalage-titre" className="display mb-3 text-2xl">
          Mettre à jour mon montant
        </h2>
        {open && <RecalibrateForm onDone={onClose} />}
      </div>
    </dialog>
  );
}
