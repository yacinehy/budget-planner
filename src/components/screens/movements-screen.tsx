"use client";

import { useState } from "react";
import { budgetPeriod, formatEuros, formatMonth, type Cents } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { Gauge } from "../gauge";
import { StatementImport } from "../statement-import";
import { formatDay, MovementForm, MovementRow, useMovements, type Movement, type MovementKind } from "../spend";
import { Card, EmptyNote, MoneyField, ScreenHeader, Segmented, useFlash } from "../ui";

type Filter = "all" | MovementKind;

/** Le quotidien : on note ce qu'on dépense et ce qu'on reçoit en plus, ça bouge le reste à vivre. */
export function MovementsScreen() {
  const { month, data } = useBudget();
  const movements = useMovements(month);
  const period = budgetPeriod(month, data.payday);
  // Mois de départ : on compte à partir de la déclaration, sans provision.
  const isStart = data.start?.month === month;
  const [filter, setFilter] = useState<Filter>("all");
  const [flashId, flash] = useFlash();
  const monthName = formatMonth(month).split(" ")[0];

  const spent = movements.filter((m) => m.kind === "expense").reduce((a, m) => a + m.cents, 0);
  const received = movements.filter((m) => m.kind === "income").reduce((a, m) => a + m.cents, 0);
  const shown = movements.filter((m) => filter === "all" || m.kind === filter);

  return (
    <>
      <ScreenHeader title="Mouvements">
        Ce que tu dépenses au jour le jour et l&apos;argent qui rentre en plus, du {formatDay(isStart ? data.start!.date : period.start).toLowerCase()} au {formatDay(period.end).toLowerCase()}. Chaque ligne met ton reste à vivre à jour.
      </ScreenHeader>

      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-12 lg:gap-5">
          <ProvisionCard spent={spent} monthName={monthName} isStart={isStart} />
          <section className="card p-5" aria-label={`Rentrées de ${monthName}`}>
            <p className="text-sm font-medium text-ink-soft">Rentrées en {monthName}</p>
            <p className="num mt-1 text-3xl font-bold text-gain">+{formatEuros(received)}</p>
            <p className="mt-3 text-sm text-ink-soft">Remboursements, ventes, cadeaux… l&apos;argent qui rentre en plus de tes revenus.</p>
          </section>
        </div>

        <Card title="Noter un mouvement" className="lg:col-span-12">
          <MovementForm onAdded={(id) => flash(id)} />
          <StatementImport />
        </Card>

        <Card
          title={`Historique de ${monthName}`}
          className="lg:col-span-12"
          aside={
            <Segmented<Filter>
              legend="Afficher"
              hideLegend
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: `Tout (${movements.length})` },
                { value: "expense", label: "Dépenses" },
                { value: "income", label: "Rentrées" },
              ]}
            />
          }
        >
          {shown.length === 0 ? (
            <EmptyNote>Rien de noté en {formatMonth(month)}. Utilise le formulaire ci-dessus, ou « + Ajouter » depuis n&apos;importe quel écran.</EmptyNote>
          ) : (
            <ByDay movements={shown} flashId={flashId} />
          )}
        </Card>
      </div>
    </>
  );
}

/** Mouvements regroupés par jour, comme un relevé de banque. */
function ByDay({ movements, flashId }: { movements: Movement[]; flashId: string | null }) {
  const days = new Map<string, Movement[]>();
  for (const m of movements) days.set(m.date, [...(days.get(m.date) ?? []), m]);

  return (
    <div className="space-y-5">
      {[...days].map(([date, list]) => {
        const net = list.reduce((a, m) => a + (m.kind === "income" ? m.cents : -m.cents), 0);
        return (
          <section key={date} aria-label={formatDay(date)}>
            <div className="mb-1 flex items-baseline justify-between border-b border-line pb-1.5 text-sm text-ink-soft">
              <h3 className="font-semibold">{formatDay(date)}</h3>
              <span className="num">
                {net > 0 ? "+" : net < 0 ? "−" : ""}
                {formatEuros(Math.abs(net))}
              </span>
            </div>
            <ul>
              {list.map((m) => (
                <MovementRow key={`${m.kind}-${m.id}`} movement={m} flash={flashId === m.id} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/**
 * Dépenses du mois face à la provision : la provision est retenue d'avance dans le reste à vivre,
 * les dépenses ne comptent en plus qu'une fois qu'elles la dépassent.
 */
function ProvisionCard({ spent, monthName, isStart }: { spent: Cents; monthName: string; isStart: boolean }) {
  const { data, setContingency } = useBudget();
  const provision = isStart ? 0 : data.contingencyMonthly;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<number | null>(provision);
  const over = provision > 0 && spent > provision;

  return (
    <section className="card p-5" aria-label={`Dépenses de ${monthName}`}>
      <p className="text-sm font-medium text-ink-soft">Dépenses en {monthName}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <span className="num text-3xl font-bold">−{formatEuros(spent)}</span>
        {provision > 0 && <span className="text-sm text-ink-soft">sur {formatEuros(provision)} prévus</span>}
      </p>
      {provision > 0 && <Gauge spent={spent} limit={provision} label="Dépenses par rapport à la provision" className="mt-3" />}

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
            <MoneyField label="Prévu par mois" value={draft} onChange={setDraft} autoFocus />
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
          <p className={`mt-3 text-sm ${over ? "font-semibold text-loss" : "text-ink-soft"}`}>
            {isStart
              ? "Mois de départ : chaque dépense notée depuis ta situation de départ est déduite directement."
              : provision === 0
              ? "Chaque dépense est déduite directement."
              : over
                ? `Prévision dépassée de ${formatEuros(spent - provision)}.`
                : `Encore ${formatEuros(provision - spent)} avant de dépasser. Ce montant prévu est déjà retiré de ton reste à vivre.`}
          </p>
          <button
            type="button"
            className="link mt-2 text-sm"
            onClick={() => {
              setDraft(provision);
              setEditing(true);
            }}
          >
            {provision ? "Changer le montant prévu" : "Prévoir un montant par mois"}
          </button>
        </>
      )}
    </section>
  );
}
