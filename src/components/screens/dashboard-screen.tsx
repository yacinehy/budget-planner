"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  addMonths,
  computeMonth,
  formatEuros,
  formatMonth,
  formatMonthShort,
  projectMonths,
  projectSavings,
  voucherState,
  type Cents,
  type MonthBudget,
} from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { useMonthBudget } from "@/lib/store/use-month-budget";
import { AnimatedAmount } from "../animated-amount";
import { GiftCard } from "../gift-card";
import { MoneySplit } from "../money-split";
import { ProjectionChart } from "../projection-chart";
import { SavingsChart } from "../savings-chart";
import { StartSetup } from "../start-setup";
import { MovementRow, useMovements } from "../spend";
import { Card, EmptyNote } from "../ui";

const HORIZON = 6;

/** Ce qui rentre (revenus + rentrées) et ce qui sort (tout sauf l'épargne) sur le mois. */
const inflow = (b: MonthBudget) => b.income + b.oneOffIncome;
const outflow = (b: MonthBudget) => b.expenses + b.pocketsAllocated + b.unexpectedCharged + Math.max(0, b.wishes - b.vouchers);

/** L'accueil : combien il me reste, d'où ça vient, et ce qui demande un coup d'œil. */
export function DashboardScreen() {
  const { data, month } = useBudget();
  const { saved } = useMonthBudget();
  const previous = useMemo(() => computeMonth(data, addMonths(month, -1)), [data, month]);
  // Avant le mois de départ, il n'y a rien de fiable à comparer.
  const compare = !data.start || month > data.start.month;
  const projection = useMemo(() => projectMonths(data, month, HORIZON), [data, month]);

  if (!data.start) return <Welcome />;

  return (
    <>
      <Greeting />

      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <Hero budget={saved} />

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:col-span-7 lg:gap-5">
          <Kpi
            label="Entrées"
            value={inflow(saved)}
            previous={compare ? inflow(previous) : 0}
            prevMonth={previous.month}
            rising="good"
            href="/budget"
            note={
              saved.opening !== null
                ? "Ta situation de départ"
                : saved.oneOffIncome > 0
                  ? `Dont ${formatEuros(saved.oneOffIncome)} de rentrées en plus`
                  : "Tes revenus du mois"
            }
          />
          <Kpi
            label="Sorties"
            value={outflow(saved)}
            previous={compare ? outflow(previous) : 0}
            prevMonth={previous.month}
            rising="bad"
            href="/mouvements"
            note={`Dont ${formatEuros(saved.unexpectedSpent)} de dépenses notées`}
          />
          <SavingsKpi />
        </div>

        <Card title="Où part ton argent" className="lg:col-span-7">
          <MoneySplit budget={saved} />
        </Card>

        <Card title={`Les ${HORIZON} prochains mois`} action={{ href: "/envies", label: "Tester une envie" }} className="lg:col-span-5">
          <p className="-mt-2 mb-6 text-sm text-ink-soft">Ton reste à vivre, mois par mois, avec ce qui est prévu.</p>
          <ProjectionChart months={projection} />
        </Card>

        <Card title="Derniers mouvements" action={{ href: "/mouvements", label: "Tout voir" }} className="lg:col-span-7">
          <RecentMovements />
        </Card>

        <div className="grid content-start gap-4 lg:col-span-5 lg:gap-5">
          <Card title="Bons à utiliser" action={{ href: "/envies#bons", label: "Tous les bons" }}>
            <Vouchers />
          </Card>
          <Card title="Envies prévues ce mois-ci" action={{ href: "/envies", label: "Mes envies" }}>
            <PlannedWishes budget={saved} />
          </Card>
        </div>
      </div>
    </>
  );
}

/** Premier lancement : on part de la situation réelle du moment, pas d'un mois reconstitué. */
function Welcome() {
  return (
    <div className="mx-auto max-w-2xl pt-4">
      <h1 className="display text-[clamp(2rem,7vw,2.75rem)]">Bienvenue</h1>
      <p className="mt-1 text-ink-soft">
        Ton mois a sans doute déjà commencé : ta paie est tombée, tu as déjà fait des achats. Plutôt que de tout reconstituer, pars de ce qu&apos;il te reste
        aujourd&apos;hui.
      </p>
      <section className="card mt-6 p-5 sm:p-7" aria-label="Situation de départ">
        <h2 className="display mb-5 text-xl">Ta situation de départ</h2>
        <StartSetup askSavings />
      </section>
    </div>
  );
}

function Greeting() {
  const { month } = useBudget();
  const hour = new Date().getHours();
  const hello = hour < 5 || hour >= 18 ? "Bonsoir" : "Bonjour";
  return (
    <div className="mb-6 pt-2 lg:mb-8">
      <h1 className="display text-[clamp(2rem,7vw,2.75rem)]">{hello}</h1>
      <p className="mt-1 text-ink-soft">Voici où tu en es en {formatMonth(month).split(" ")[0]}.</p>
    </div>
  );
}

function daysIn(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

function Hero({ budget }: { budget: MonthBudget }) {
  const over = budget.remaining < 0;
  const income = inflow(budget);
  const perDay = Math.max(0, Math.floor(budget.remaining / daysIn(budget.month)));
  const share = income > 0 ? Math.max(0, Math.min(100, Math.round((budget.remaining / income) * 100))) : 0;

  return (
    <section className="hero-card flex flex-col justify-between gap-8 p-6 sm:p-7 lg:col-span-5" data-over={over} aria-labelledby="hero-titre">
      <div>
        <h2 id="hero-titre" className="font-medium opacity-85">
          Reste à vivre en {formatMonth(budget.month).split(" ")[0]}
        </h2>
        <p className="mt-2" aria-live="polite">
          <AnimatedAmount cents={budget.remaining} className="hero-amount" />
        </p>
      </div>
      <div>
        <p className="font-medium">
          {over ? `Tu es à découvert de ${formatEuros(-budget.remaining)} ce mois-ci.` : `Soit ${formatEuros(perDay)} par jour sur le mois.`}
        </p>
        {budget.opening !== null && <p className="mt-1 text-sm opacity-85">Mois de départ : {formatEuros(budget.opening)} déclarés au début</p>}
        {budget.carryIn !== 0 && (
          <p className="mt-1 text-sm opacity-85">
            Dont {budget.carryIn > 0 ? "+" : "−"}
            {formatEuros(Math.abs(budget.carryIn))} reportés de {formatMonth(addMonths(budget.month, -1)).split(" ")[0]}
          </p>
        )}
        {!over && income > 0 && (
          <>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/25" aria-hidden="true">
              <div className="h-full rounded-full bg-white transition-[width] duration-700" style={{ width: `${share}%` }} />
            </div>
            <p className="mt-2 text-sm opacity-85">{share} % de tes entrées restent libres</p>
          </>
        )}
      </div>
    </section>
  );
}

/** Chiffre clé avec son évolution depuis le mois précédent. */
function Kpi({
  label,
  value,
  previous,
  prevMonth,
  rising,
  href,
  note,
}: {
  label: string;
  value: Cents;
  previous: Cents;
  prevMonth: string;
  rising: "good" | "bad";
  href: string;
  note: string;
}) {
  const change = previous > 0 ? Math.round(((value - previous) / previous) * 100) : null;
  const tone = change === null || change === 0 ? undefined : (change > 0) === (rising === "good") ? "gain" : "loss";

  return (
    <Link href={href} className="card flex flex-col gap-3 p-5 transition-shadow hover:shadow-lg">
      <p className="text-sm font-medium text-ink-soft">{label}</p>
      <p className="num text-2xl font-bold xl:text-3xl">{formatEuros(value)}</p>
      {change !== null && (
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
          <span className="chip" data-tone={tone}>
            {change > 0 ? "+" : change < 0 ? "−" : ""}
            {Math.abs(change)} %
          </span>
          vs {formatMonthShort(prevMonth)}
        </p>
      )}
      <p className="mt-auto border-t border-line pt-3 text-xs text-ink-soft">{note}</p>
    </Link>
  );
}

/** L'épargne au mois affiché : le relevé s'il y en a un ce mois-là, sinon la projection avec les virements prévus. */
function SavingsKpi() {
  const { data, thisMonth, month } = useBudget();
  const { saved } = useMonthBudget();
  const { latest, points } = useMemo(() => projectSavings(data, month, { horizon: 12, history: 3 }), [data, month]);
  const atMonth = points.findLast((p) => p.month <= month);
  const value = atMonth?.amount ?? latest?.amount_cents ?? 0;
  const projected = atMonth?.kind === "projected" && latest !== null;
  const hasCurve = points.some((p) => p.amount !== 0);
  const inAYear = points.at(-1)?.amount ?? 0;

  return (
    <Link href="/epargne" className="card col-span-2 flex flex-col gap-3 p-5 transition-shadow hover:shadow-lg sm:col-span-1">
      <p className="text-sm font-medium text-ink-soft">{projected ? `De côté fin ${formatMonth(month).split(" ")[0]} (prévu)` : "De côté"}</p>
      <p className="num text-2xl font-bold xl:text-3xl">{formatEuros(value)}</p>
      {hasCurve ? (
        <div aria-hidden="true" className="pointer-events-none -mx-1">
          <SavingsChart points={points} today={thisMonth} label="Épargne sur un an" height={40} compact />
        </div>
      ) : (
        <p className="text-xs text-ink-soft">Note ce que tu as de côté pour suivre ta courbe.</p>
      )}
      <p className="mt-auto border-t border-line pt-3 text-xs text-ink-soft">
        {saved.savings > 0 ? `+${formatEuros(saved.savings)} de virements ce mois-ci · ` : ""}
        {hasCurve ? `${formatEuros(inAYear)} un an plus tard` : "Aucun virement prévu"}
      </p>
    </Link>
  );
}

function RecentMovements() {
  const { month } = useBudget();
  const movements = useMovements(month).slice(0, 6);
  if (movements.length === 0) {
    return <EmptyNote>Rien de noté ce mois-ci. Touche « + Ajouter » en haut pour noter une dépense ou une rentrée.</EmptyNote>;
  }
  return (
    <ul>
      {movements.map((m) => (
        <MovementRow key={`${m.kind}-${m.id}`} movement={m} showDate />
      ))}
    </ul>
  );
}

function Vouchers() {
  const { data, today } = useBudget();
  const list = data.vouchers
    .filter((v) => ["ok", "soon"].includes(voucherState(v, today)))
    .sort((a, b) => a.expires_on.localeCompare(b.expires_on))
    .slice(0, 2);

  if (list.length === 0) return <EmptyNote>Aucun bon valable pour le moment.</EmptyNote>;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {list.map((v) => (
        <GiftCard key={v.id} voucher={v} today={today} />
      ))}
    </div>
  );
}

function PlannedWishes({ budget }: { budget: MonthBudget }) {
  if (budget.wishShares.length === 0) {
    return (
      <EmptyNote>
        Aucune envie prévue ce mois-ci.{" "}
        <Link href="/envies" className="link">
          Choisir une envie
        </Link>
      </EmptyNote>
    );
  }
  return (
    <ul>
      {budget.wishShares.map(({ wish, share, installment }) => (
        <li key={`${wish.id}-${installment}`} className="flex items-center justify-between gap-3 border-b border-line py-2.5 last:border-0">
          <span className="min-w-0">
            <span className="block truncate font-medium">{wish.name}</span>
            {wish.spread_months > 1 && (
              <span className="text-sm text-ink-soft">
                Mensualité {installment + 1} sur {wish.spread_months}
              </span>
            )}
          </span>
          <span className="num font-semibold">{formatEuros(share)}</span>
        </li>
      ))}
    </ul>
  );
}
