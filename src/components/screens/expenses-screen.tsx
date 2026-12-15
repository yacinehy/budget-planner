"use client";

import { useState } from "react";
import { budgetPeriod, formatEuros, formatMonth, type Cents } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { useRecalibrate } from "../app-shell";
import { Gauge } from "../gauge";
import { StatementImport } from "../statement-import";
import { formatDay, MovementForm, MovementRow, useMovements, type Movement, type MovementKind } from "../spend";
import { Card, EmptyNote, MoneyField, ScreenHeader, Segmented, useFlash } from "../ui";

type Filter = "all" | MovementKind;

/** Le quotidien : ce qu'on dépense au jour le jour, et l'argent qui rentre en plus des revenus. */
export function ExpensesScreen() {
  const { month, data } = useBudget();
  const movements = useMovements(month);
  const period = budgetPeriod(month, data.payday);
  // Mois de départ : on compte à partir du point de départ, sans budget du quotidien.
  const isStart = data.start?.month === month;
  const [filter, setFilter] = useState<Filter>("all");
  const [flashId, flash] = useFlash();
  const openRecalibrate = useRecalibrate();
  const monthName = formatMonth(month).split(" ")[0];
  const from = formatDay(isStart ? data.start!.date : period.start).toLowerCase();
  const to = formatDay(period.end).toLowerCase();

  const spent = movements.filter((m) => m.kind === "expense").reduce((a, m) => a + m.cents, 0);
  const received = movements.filter((m) => m.kind === "income").reduce((a, m) => a + m.cents, 0);
  const shown = movements.filter((m) => filter === "all" || m.kind === filter);

  return (
    <>
      <ScreenHeader title="Dépenses">
        Note ce que tu dépenses au fil des jours, du {from} au {to}. Ce qu&apos;il te reste baisse aussitôt.
      </ScreenHeader>

      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <Card title="Noter une dépense" className="lg:col-span-8">
          <MovementForm onAdded={(id) => flash(id)} />
          <StatementImport />
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-5">
            <button type="button" className="btn btn-ghost btn-sm" onClick={openRecalibrate}>
              Mettre à jour mon montant
            </button>
            <p className="text-sm text-ink-soft">Pas envie de tout noter ? Dis juste combien il te reste.</p>
          </div>
        </Card>

        <div className="grid content-start gap-4 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1 lg:gap-5">
          <DailyBudgetCard spent={spent} monthName={monthName} isStart={isStart} />
          {received > 0 && (
            <section className="card p-5" aria-label={`Argent en plus en ${monthName}`}>
              <p className="text-sm font-medium text-ink-soft">Argent en plus en {monthName}</p>
              <p className="num mt-1 text-3xl font-bold text-gain">+{formatEuros(received)}</p>
            </section>
          )}
        </div>

        <Card
          title={`En ${monthName}`}
          className="lg:col-span-12"
          aside={
            received > 0 ? (
              <Segmented<Filter>
                legend="Afficher"
                hideLegend
                value={filter}
                onChange={setFilter}
                options={[
                  { value: "all", label: "Tout" },
                  { value: "expense", label: "Dépenses" },
                  { value: "income", label: "Argent en plus" },
                ]}
              />
            ) : undefined
          }
        >
          {shown.length === 0 ? (
            <EmptyNote>Rien de noté pour l&apos;instant. Ta première dépense s&apos;ajoute juste au-dessus.</EmptyNote>
          ) : (
            <ByDay movements={shown} flashId={flashId} />
          )}
        </Card>
      </div>
    </>
  );
}

/** Dépenses regroupées par jour, comme un relevé de banque. */
function ByDay({ movements, flashId }: { movements: Movement[]; flashId: string | null }) {
  const days = new Map<string, Movement[]>();
  for (const m of movements) days.set(m.date, [...(days.get(m.date) ?? []), m]);

  return (
    <div className="space-y-5">
      {[...days].map(([date, list]) => (
        <section key={date} aria-label={formatDay(date)}>
          <h3 className="mb-1 border-b border-line pb-1.5 text-sm font-semibold text-ink-soft">{formatDay(date)}</h3>
          <ul>
            {list.map((m) => (
              <MovementRow key={`${m.kind}-${m.id}`} movement={m} flash={flashId === m.id} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Le budget du quotidien : ce qu'on se donne pour les courses, sorties et imprévus du mois, et où on en est. */
function DailyBudgetCard({ spent, monthName, isStart }: { spent: Cents; monthName: string; isStart: boolean }) {
  const { data, setContingency } = useBudget();
  const budget = isStart ? 0 : data.contingencyMonthly;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<number | null>(budget);
  const over = budget > 0 && spent > budget;

  return (
    <section className="card p-5" aria-label={`Dépensé en ${monthName}`}>
      <p className="text-sm font-medium text-ink-soft">Dépensé en {monthName}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <span className="num text-3xl font-bold">{formatEuros(spent)}</span>
        {budget > 0 && <span className="text-sm text-ink-soft">sur {formatEuros(budget)} prévus</span>}
      </p>
      {budget > 0 && <Gauge spent={spent} limit={budget} label="Dépensé par rapport au budget du quotidien" className="mt-3" />}

      {editing ? (
        <form
          className="mt-4 flex flex-wrap items-end gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            await setContingency(draft ?? 0);
            setEditing(false);
          }}
        >
          <div className="w-32">
            <MoneyField label="Par mois" value={draft} onChange={setDraft} autoFocus />
          </div>
          <button type="submit" className="btn btn-sm min-h-11">
            Enregistrer
          </button>
          <button type="button" className="btn btn-ghost btn-sm min-h-11" onClick={() => setEditing(false)}>
            Annuler
          </button>
        </form>
      ) : (
        <>
          {over && <p className="mt-3 text-sm font-semibold text-loss">{formatEuros(spent - budget)} de plus que prévu.</p>}
          {!over && budget > 0 && <p className="mt-3 text-sm text-ink-soft">Encore {formatEuros(budget - spent)} avant d&apos;atteindre ton budget du quotidien.</p>}
          {!isStart && (
            <button
              type="button"
              className="link mt-2 text-sm"
              onClick={() => {
                setDraft(budget);
                setEditing(true);
              }}
            >
              {budget ? "Changer mon budget du quotidien" : "Me fixer un budget du quotidien"}
            </button>
          )}
        </>
      )}
    </section>
  );
}
