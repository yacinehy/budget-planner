"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  allocateVouchers,
  formatEuros,
  formatMonth,
  formatMonthShort,
  projectMonths,
  scheduledCandidates,
  totalUses,
  type MonthBudget,
  type SimulationPick,
  type WishlistItem,
} from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { useMonthBudget, useSimulatedData } from "@/lib/store/use-month-budget";
import { EmptyNote, ScreenHeader } from "../ui";

const SPREADS = [1, 2, 3, 4, 6, 10, 12];
const HORIZON = 6;

export function SimulationScreen() {
  const { data, month, picks, setPicks, picksDirty, resetPicks, update } = useBudget();
  const simData = useSimulatedData();
  const { simulated } = useMonthBudget();
  const [saving, setSaving] = useState(false);

  const candidates = data.wishes.filter((w) => w.status !== "bought");
  const discounts = useMemo(
    () => allocateVouchers(scheduledCandidates(simData.wishes), simData.vouchers),
    [simData.wishes, simData.vouchers],
  );
  const projection = useMemo(() => projectMonths(simData, month, HORIZON), [simData, month]);
  const firstShort = projection.find((m) => m.remaining < 0);

  function toggle(w: WishlistItem, on: boolean) {
    const next = new Map(picks);
    if (on) next.set(w.id, { startMonth: month, spread: w.spread_months || 1 });
    else next.delete(w.id);
    setPicks(next);
  }

  function change(id: string, patch: Partial<SimulationPick>) {
    const current = picks.get(id);
    if (!current) return;
    setPicks(new Map(picks).set(id, { ...current, ...patch }));
  }

  async function savePlan() {
    setSaving(true);
    for (const w of candidates) {
      const pick = picks.get(w.id);
      if (pick) {
        if (w.status !== "planned" || w.target_month !== pick.startMonth || w.spread_months !== pick.spread) {
          await update("wishes", w.id, { status: "planned", target_month: pick.startMonth, spread_months: pick.spread });
        }
      } else if (w.status === "planned") {
        await update("wishes", w.id, { status: "wish", target_month: null, spread_months: 1 });
      }
    }
    resetPicks();
    setSaving(false);
  }

  return (
    <>
      <ScreenHeader kicker={formatMonth(month)} title="Simulation">
        Coche des envies et regarde le reste à vivre bouger. Rien n&apos;est enregistré tant que tu ne valides pas le plan.
      </ScreenHeader>

      <Verdict budget={simulated} firstShort={firstShort} />

      <section aria-label="Envies à simuler" className="mt-8">
        {candidates.length === 0 ? (
          <EmptyNote>
            Aucune envie à simuler. <Link href="/envies" className="font-semibold underline underline-offset-4">Ajoute-en une dans ta wishlist</Link>.
          </EmptyNote>
        ) : (
          <ul className="border-t-2 border-ink">
            {candidates.map((w) => {
              const pick = picks.get(w.id);
              const discount = totalUses(discounts.get(w.id));
              return (
                <li key={w.id} className={`border-b border-rule py-3 transition-colors ${pick ? "bg-note/5" : ""}`}>
                  <label className="ledger-row cursor-pointer">
                    <span className="flex min-w-0 items-center gap-3">
                      <input type="checkbox" className="pick" checked={Boolean(pick)} onChange={(e) => toggle(w, e.target.checked)} />
                      <span className="min-w-0">
                        <span className="block truncate text-lg font-semibold">{w.name}</span>
                        {w.store && <span className="block text-sm text-ink-soft">{w.store}</span>}
                      </span>
                    </span>
                    <span className="leader" aria-hidden="true" />
                    <span className="text-right">
                      {discount > 0 && <span className="num mr-2 text-base text-ink-soft line-through">{formatEuros(w.price_cents)}</span>}
                      <span className="num text-2xl font-bold">{formatEuros(w.price_cents - discount)}</span>
                    </span>
                  </label>
                  {pick && (
                    <div className="mt-3 flex flex-wrap items-end gap-4 pl-[2.65rem]">
                      <div>
                        <label htmlFor={`start-${w.id}`} className="eyebrow mb-1 block text-ink-soft">
                          À partir de
                        </label>
                        <input
                          id={`start-${w.id}`}
                          type="month"
                          className="field py-1"
                          value={pick.startMonth}
                          onChange={(e) => e.target.value && change(w.id, { startMonth: e.target.value })}
                        />
                      </div>
                      <div>
                        <label htmlFor={`spread-${w.id}`} className="eyebrow mb-1 block text-ink-soft">
                          Étaler sur
                        </label>
                        <select
                          id={`spread-${w.id}`}
                          className="field py-1"
                          value={pick.spread}
                          onChange={(e) => change(w.id, { spread: Number(e.target.value) })}
                        >
                          {SPREADS.map((n) => (
                            <option key={n} value={n}>
                              {n === 1 ? "en une fois" : `${n} mois · ${formatEuros(Math.round((w.price_cents - discount) / n))}/mois`}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className="btn" disabled={!picksDirty || saving} onClick={savePlan}>
          {saving ? "Enregistrement…" : "Enregistrer ce plan"}
        </button>
        <button type="button" className="btn btn-ghost" disabled={!picksDirty || saving} onClick={resetPicks}>
          Revenir au plan enregistré
        </button>
      </div>

      <Projection months={projection} />
    </>
  );
}

function Verdict({ budget, firstShort }: { budget: MonthBudget; firstShort?: MonthBudget }) {
  if (budget.remaining < 0) {
    return (
      <p role="status" className="border-l-4 border-stamp-ink bg-stamp/10 px-3 py-2 font-semibold text-stamp-ink">
        Ça ne passe pas : il manque {formatEuros(-budget.remaining)} en {formatMonth(budget.month)}. Décoche une envie ou étale-la sur plus de mois.
      </p>
    );
  }
  if (firstShort) {
    return (
      <p role="status" className="border-l-4 border-stamp-ink px-3 py-2 font-semibold text-stamp-ink">
        Ce mois-ci passe, mais {formatMonth(firstShort.month)} finit à {formatEuros(firstShort.remaining)}.
      </p>
    );
  }
  return (
    <p role="status" className="border-l-4 border-note px-3 py-2 font-semibold text-note">
      Ça passe : il te reste {formatEuros(budget.remaining)} en {formatMonth(budget.month)}, et les {HORIZON - 1} mois suivants restent positifs.
    </p>
  );
}

/** Le reste à vivre des prochains mois, en colonnes de part et d'autre de zéro, sur une même échelle. */
function Projection({ months }: { months: MonthBudget[] }) {
  const maxPos = Math.max(0, ...months.map((m) => m.remaining));
  const maxNeg = Math.max(0, ...months.map((m) => -m.remaining));
  const range = Math.max(1, maxPos + maxNeg);
  const zero = (maxPos / range) * 100; // position de la ligne zéro depuis le haut, en %

  return (
    <section aria-labelledby="proj-title" className="mt-14">
      <h2 id="proj-title" className="display text-2xl">
        Les {HORIZON} prochains mois
      </h2>
      <p className="text-sm text-ink-soft">Reste à vivre avec cette simulation.</p>
      <ol className="mt-5 grid grid-cols-6 gap-1.5 sm:gap-3">
        {months.map((m) => {
          const neg = m.remaining < 0;
          const size = (Math.abs(m.remaining) / range) * 100;
          return (
            <li key={m.month} className="flex flex-col items-stretch text-center">
              <span className={`num mb-1 text-sm font-bold sm:text-base ${neg ? "text-stamp-ink" : ""}`}>
                {formatEuros(m.remaining).replace(/\s?€/, "")}
              </span>
              <div className="relative h-36" aria-hidden="true">
                <div
                  className={`absolute inset-x-0 transition-all duration-700 ease-[var(--ease-ink)] ${neg ? "bg-stamp-ink" : "bg-note"}`}
                  style={neg ? { top: `${zero}%`, height: `${size}%` } : { top: `${zero - size}%`, height: `${size}%` }}
                />
                <div className="absolute inset-x-[-0.4rem] h-[3px] -translate-y-1/2 bg-ink" style={{ top: `${zero}%` }} />
              </div>
              <span className="eyebrow mt-1.5 text-ink-soft">{formatMonthShort(m.month)}</span>
              <span className="sr-only">
                {formatMonth(m.month)} : {formatEuros(m.remaining)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
