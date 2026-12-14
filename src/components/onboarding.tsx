"use client";

import { useRef, useState } from "react";
import { budgetMonthOf, budgetPeriod, formatEuros, type Cents } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { PaydayPicker } from "./payday-picker";
import { MoneyField } from "./ui";

interface Draft {
  key: number;
  label: string;
  amount: Cents | null;
}

const INCOME_SUGGESTIONS = ["Salaire", "CAF", "Prime d'activité", "APL", "Bourse", "Pension"];
const FIXED_SUGGESTIONS = ["Loyer", "Électricité", "Internet", "Téléphone", "Assurance", "Transport", "Abonnements", "Crédit"];

const DAY = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
const longDay = (iso: string) => DAY.format(new Date(`${iso}T00:00:00Z`));

let nextKey = 1;
const ready = (d: Draft) => d.label.trim() !== "" && d.amount !== null && d.amount > 0;

/**
 * Installation guidée d'un nouveau compte : une question par écran.
 * À la fin, l'appli calcule elle-même le point de départ (compte − dépenses fixes pas encore payées).
 */
export function Onboarding() {
  const { today, insertMany, insert, setPayday, setStart } = useBudget();
  const [step, setStep] = useState(0);
  const [payday, setPaydayDraft] = useState<number | null>(null);
  const [incomes, setIncomes] = useState<Draft[]>([{ key: nextKey++, label: "Salaire", amount: null }]);
  const [fixed, setFixed] = useState<Draft[]>([]);
  const [balance, setBalance] = useState<Cents | null>(null);
  const [unpaid, setUnpaid] = useState<Set<number>>(new Set());
  const [savedAside, setSavedAside] = useState<Cents | null>(null);
  const [busy, setBusy] = useState(false);

  const month = budgetMonthOf(today, payday);
  const period = budgetPeriod(month, payday);
  const fixedReady = fixed.filter(ready);
  const stillToPay = fixedReady.filter((d) => unpaid.has(d.key)).reduce((a, d) => a + (d.amount ?? 0), 0);
  const opening = (balance ?? 0) - stillToPay;

  async function finish() {
    if (balance === null) return;
    setBusy(true);
    const line = (kind: "income" | "expense") => (d: Draft) => ({
      kind,
      label: d.label.trim(),
      amount_cents: d.amount!,
      start_month: month,
      end_month: null,
    });
    const rows = [...incomes.filter(ready).map(line("income")), ...fixedReady.map(line("expense"))];
    if (rows.length) await insertMany("items", rows);
    if (payday !== null) await setPayday(payday);
    if (savedAside) await insert("savings", { noted_on: today, amount_cents: savedAside });
    await setStart({ month, date: today, amountCents: opening });
    setBusy(false);
  }

  const steps = [
    {
      title: "Quand reçois-tu ta paie ?",
      intro: "Pour savoir quand ton mois commence vraiment.",
      body: <PaydayPicker value={payday} onChange={setPaydayDraft} />,
    },
    {
      title: "Qu'est-ce que tu reçois chaque mois ?",
      intro: "Ton salaire et tes aides. Touche une suggestion ou ajoute la tienne.",
      body: <DraftList drafts={incomes} setDrafts={setIncomes} suggestions={INCOME_SUGGESTIONS} />,
    },
    {
      title: "Qu'est-ce qui part tout seul chaque mois ?",
      intro: "Loyer, factures, abonnements… Tu pourras en ajouter plus tard.",
      body: <DraftList drafts={fixed} setDrafts={setFixed} suggestions={FIXED_SUGGESTIONS} />,
    },
    {
      title: "Et aujourd'hui, où en es-tu ?",
      intro: "On part de là, pas besoin de reconstituer le début du mois.",
      body: (
        <div className="space-y-5">
          <MoneyField label="Sur ton compte aujourd'hui" value={balance} onChange={setBalance} large autoFocus />
          {fixedReady.length > 0 && (
            <fieldset>
              <legend className="label">Qu&apos;est-ce qui n&apos;est pas encore passé ce mois-ci ?</legend>
              <ul className="mt-1 space-y-1">
                {fixedReady.map((d) => (
                  <li key={d.key}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-mist">
                      <input
                        type="checkbox"
                        className="pick"
                        checked={unpaid.has(d.key)}
                        onChange={(e) => {
                          const next = new Set(unpaid);
                          if (e.target.checked) next.add(d.key);
                          else next.delete(d.key);
                          setUnpaid(next);
                        }}
                      />
                      <span className="flex-1">{d.label}</span>
                      <span className="num font-semibold">{formatEuros(d.amount!)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}
          <div className="w-48">
            <MoneyField label="De côté (facultatif)" value={savedAside} onChange={setSavedAside} required={false} />
          </div>
          {balance !== null && (
            <p className="rounded-xl bg-accent-soft px-4 py-3 text-accent-ink" role="status">
              Il te reste donc <strong className="num text-lg">{formatEuros(opening)}</strong> pour vivre jusqu&apos;au {longDay(period.end)}.
            </p>
          )}
        </div>
      ),
    },
  ];
  const current = steps[step];
  const last = step === steps.length - 1;

  return (
    <div className="mx-auto max-w-xl pt-2 sm:pt-6">
      <p className="text-sm font-medium text-ink-soft">
        Étape {step + 1} sur {steps.length}
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-accent-soft" aria-hidden="true">
        <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
      </div>

      <section className="card mt-6 p-5 sm:p-7" aria-labelledby="etape-titre">
        <h1 id="etape-titre" className="display text-[clamp(1.6rem,6vw,2.1rem)]">
          {current.title}
        </h1>
        <p className="mb-6 mt-1 text-ink-soft">{current.intro}</p>
        {current.body}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          {step > 0 ? (
            <button type="button" className="btn btn-ghost" onClick={() => setStep(step - 1)} disabled={busy}>
              Retour
            </button>
          ) : (
            <span />
          )}
          {last ? (
            <button type="button" className="btn" onClick={finish} disabled={busy || balance === null}>
              {busy ? "Un instant…" : "C'est parti"}
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => setStep(step + 1)}>
              Continuer
            </button>
          )}
        </div>
      </section>
      {step === 0 && <p className="mt-4 text-center text-sm text-ink-soft">Tout se change ensuite dans Budget et Réglages.</p>}
    </div>
  );
}

/** Liste de lignes « nom + montant », avec des suggestions qu'on ajoute d'un geste. */
function DraftList({ drafts, setDrafts, suggestions }: { drafts: Draft[]; setDrafts: (d: Draft[]) => void; suggestions: string[] }) {
  const listRef = useRef<HTMLUListElement>(null);
  const used = new Set(drafts.map((d) => d.label.trim().toLowerCase()));

  function add(label: string) {
    const draft = { key: nextKey++, label, amount: null };
    setDrafts([...drafts, draft]);
    // On va droit au montant (ou au nom pour une ligne libre).
    requestAnimationFrame(() => {
      const row = listRef.current?.querySelector<HTMLElement>(`[data-key="${draft.key}"]`);
      row?.querySelector<HTMLInputElement>(label ? "input[inputmode=decimal]" : "input")?.focus();
    });
  }

  return (
    <div className="space-y-4">
      {drafts.length > 0 && (
        <ul ref={listRef} className="space-y-2">
          {drafts.map((d) => (
            <li key={d.key} data-key={d.key} className="grid grid-cols-[1fr_7.5rem_auto] items-end gap-2">
              <div className="min-w-0">
                <label htmlFor={`draft-${d.key}`} className="sr-only">
                  Nom
                </label>
                <input
                  id={`draft-${d.key}`}
                  className="field"
                  value={d.label}
                  placeholder="Nom"
                  maxLength={80}
                  onChange={(e) => setDrafts(drafts.map((x) => (x.key === d.key ? { ...x, label: e.target.value } : x)))}
                />
              </div>
              <MoneyField
                label={`Montant de ${d.label || "cette ligne"}`}
                hideLabel
                value={d.amount}
                required={false}
                onChange={(v) => setDrafts(drafts.map((x) => (x.key === d.key ? { ...x, amount: v } : x)))}
              />
              <button
                type="button"
                className="grid size-11 place-content-center rounded-full text-xl text-ink-soft hover:bg-mist hover:text-loss"
                aria-label={`Retirer ${d.label || "cette ligne"}`}
                onClick={() => setDrafts(drafts.filter((x) => x.key !== d.key))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        {suggestions
          .filter((s) => !used.has(s.toLowerCase()))
          .map((s) => (
            <button key={s} type="button" className="chip min-h-9 px-3 text-sm hover:bg-accent-soft hover:text-accent-ink" onClick={() => add(s)}>
              + {s}
            </button>
          ))}
        <button type="button" className="chip min-h-9 px-3 text-sm hover:bg-accent-soft hover:text-accent-ink" onClick={() => add("")}>
          + Autre
        </button>
      </div>
    </div>
  );
}
