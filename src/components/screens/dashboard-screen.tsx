"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  addMonths,
  budgetPeriod,
  daysBetween,
  formatEuros,
  formatMonth,
  leftToSpend,
  projectMonths,
  projectSavings,
  voucherState,
  type MonthBudget,
} from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { useMonthBudget } from "@/lib/store/use-month-budget";
import { AnimatedAmount } from "../animated-amount";
import { useQuickAdd, useRecalibrate } from "../app-shell";
import { Onboarding } from "../onboarding";
import { ProjectionChart } from "../projection-chart";
import { MovementRow, useMovements } from "../spend";
import { Card, EmptyNote } from "../ui";

const HORIZON = 6;
const DAY = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
const longDay = (iso: string) => DAY.format(new Date(`${iso}T00:00:00Z`));
const monthName = (m: string) => formatMonth(m).split(" ")[0];

/** L'accueil répond à une question : combien je peux encore dépenser ? Le reste vient en dessous. */
export function DashboardScreen() {
  const { data, month } = useBudget();
  const { saved } = useMonthBudget();
  const projection = useMemo(() => projectMonths(data, month, HORIZON), [data, month]);

  if (!data.start) return <Onboarding />;

  return (
    <>
      <h1 className="sr-only">Accueil, {formatMonth(month)}</h1>
      <div className="grid gap-4 pt-2 lg:grid-cols-12 lg:gap-5">
        <Hero budget={saved} />

        <Card title="Tes dernières dépenses" action={{ href: "/depenses", label: "Tout voir" }} className="lg:col-span-5">
          <RecentExpenses />
        </Card>

        <Alerts budget={saved} />

        <Card title="D'où vient ce chiffre" className="lg:col-span-7">
          <Breakdown budget={saved} />
        </Card>

        <Card title="Les prochains mois" className="lg:col-span-5">
          <Ahead projection={projection} />
        </Card>
      </div>
    </>
  );
}

/** Jours restants dans le mois de budget : à partir d'aujourd'hui pour le mois en cours, tout le mois sinon. */
function daysLeft(month: string, thisMonth: string, today: string, payday: number | null): { days: number; end: string } {
  const { start, end } = budgetPeriod(month, payday);
  const from = month === thisMonth ? today : start;
  return { days: Math.max(1, daysBetween(from, end) + 1), end };
}

function Hero({ budget }: { budget: MonthBudget }) {
  const { data, thisMonth, today } = useBudget();
  const openQuickAdd = useQuickAdd();
  const openRecalibrate = useRecalibrate();
  const left = leftToSpend(budget);
  const over = left < 0;
  const { days, end } = daysLeft(budget.month, thisMonth, today, data.payday);
  const perDay = Math.max(0, Math.floor(left / days));
  const label =
    budget.month === thisMonth ? "Tu peux encore dépenser" : budget.month > thisMonth ? `En ${monthName(budget.month)}, tu pourras dépenser` : `Il te restait en ${monthName(budget.month)}`;

  return (
    <section className="hero-card flex flex-col justify-between gap-6 p-6 sm:p-8 lg:col-span-7" data-over={over} aria-labelledby="hero-titre">
      <div>
        <h2 id="hero-titre" className="text-lg font-medium opacity-90">
          {over ? "Tu as dépassé de" : label}
        </h2>
        <p className="mt-2" aria-live="polite">
          <AnimatedAmount cents={Math.abs(left)} className="hero-amount" />
        </p>
        <p className="mt-3 text-lg font-medium">
          {over
            ? `Ce mois-ci, tu as dépensé ${formatEuros(-left)} de plus que ce que tu avais.`
            : budget.month < thisMonth
              ? `À la fin du ${longDay(end)}.`
              : `Jusqu'au ${longDay(end)}, soit ${formatEuros(perDay)} par jour.`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn border-white bg-white text-accent-ink hover:bg-white/90 hover:text-accent-ink" onClick={() => openQuickAdd("expense")}>
          Noter une dépense
        </button>
        <button type="button" className="btn border-white/50 bg-transparent text-white hover:border-white hover:bg-white/10" onClick={() => openQuickAdd("income")}>
          J&apos;ai reçu de l&apos;argent
        </button>
      </div>
      {budget.month === thisMonth && (
        <button type="button" className="self-start text-sm font-medium underline underline-offset-4 opacity-90 hover:opacity-100" onClick={openRecalibrate}>
          Ce n&apos;est pas le bon montant ? Mets-le à jour
        </button>
      )}
    </section>
  );
}

function RecentExpenses() {
  const { month } = useBudget();
  const movements = useMovements(month).slice(0, 5);
  if (movements.length === 0) return <EmptyNote>Rien de noté ce mois-ci. Touche « Noter une dépense » après chaque achat.</EmptyNote>;
  return (
    <ul>
      {movements.map((m) => (
        <MovementRow key={`${m.kind}-${m.id}`} movement={m} showDate />
      ))}
    </ul>
  );
}

/** Ce qui demande un coup d'œil, et seulement quand il y a quelque chose : un bon qui expire, un budget dépassé. */
function Alerts({ budget }: { budget: MonthBudget }) {
  const { data, today } = useBudget();
  const items: { text: string; href: string }[] = [];

  for (const v of data.vouchers.filter((v) => voucherState(v, today) === "soon")) {
    const days = daysBetween(today, v.expires_on);
    items.push({
      text: `Ton bon ${v.store} de ${formatEuros(v.amount_cents)} expire ${days === 0 ? "aujourd'hui" : `dans ${days} jour${days > 1 ? "s" : ""}`}.`,
      href: "/envies#bons",
    });
  }
  if (budget.opening === null && budget.contingency > 0 && budget.unexpectedSpent > budget.contingency) {
    items.push({
      text: `Tes dépenses du quotidien dépassent de ${formatEuros(budget.unexpectedSpent - budget.contingency)} ce que tu avais prévu.`,
      href: "/depenses",
    });
  }
  if (items.length === 0) return null;

  return (
    <ul className="grid gap-2 lg:col-span-12">
      {items.map((it) => (
        <li key={it.text}>
          <Link href={it.href} className="flex items-center justify-between gap-3 rounded-2xl bg-warn-soft px-5 py-3.5 font-medium text-warn hover:brightness-[0.98]">
            <span>{it.text}</span>
            <span aria-hidden="true">→</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Le calcul, en phrases : ce qui entre, ce qui sort, ce qui reste. */
function Breakdown({ budget }: { budget: MonthBudget }) {
  const { data } = useBudget();
  const start = data.start?.month === budget.month ? data.start : null;
  const wishesNet = Math.max(0, budget.wishes - budget.vouchers);
  const rows: { label: string; note?: string; value: number; href: string }[] = [
    ...(budget.opening !== null
      ? [
          {
            label: start ? `Ton montant au ${longDay(start.date)}` : "Ton montant de départ",
            note: budget.pocketsAllocated > 0 || wishesNet > 0 ? "avant tes enveloppes et achats prévus" : undefined,
            value: budget.opening,
            href: "/reglages",
          },
        ]
      : []),
    ...(budget.carryIn !== 0 ? [{ label: `Ce qu'il te restait en ${monthName(addMonths(budget.month, -1))}`, value: budget.carryIn, href: "/reglages" }] : []),
    ...(budget.opening === null && budget.income > 0 ? [{ label: "Ce que tu gagnes", value: budget.income, href: "/budget" }] : []),
    ...(budget.oneOffIncome > 0 ? [{ label: "Argent en plus", value: budget.oneOffIncome, href: "/depenses" }] : []),
    ...(budget.expenses > 0 ? [{ label: "Tes dépenses fixes", value: -budget.expenses, href: "/budget" }] : []),
    ...(budget.savings > 0 ? [{ label: "Mis de côté", value: -budget.savings, href: "/epargne" }] : []),
    ...(budget.pocketsAllocated > 0 ? [{ label: "Tes enveloppes", value: -budget.pocketsAllocated, href: "/budget#enveloppes" }] : []),
    {
      label: "Tes dépenses du mois",
      note: budget.contingency > 0 && budget.opening === null ? `sur ${formatEuros(budget.contingency)} prévus` : undefined,
      value: -budget.unexpectedSpent,
      href: "/depenses",
    },
    ...(wishesNet > 0 ? [{ label: "Tes achats prévus", value: -wishesNet, href: "/envies" }] : []),
  ];
  const left = leftToSpend(budget);

  return (
    <div>
      <ul>
        {rows.map((r) => (
          <li key={r.label}>
            <Link href={r.href} className="-mx-2 flex items-baseline justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-mist">
              <span>
                {r.label}
                {r.note && <span className="ml-2 text-sm text-ink-soft">{r.note}</span>}
              </span>
              <span className={`num font-semibold ${r.value > 0 ? "text-gain" : ""}`}>
                {r.value > 0 ? "+" : r.value < 0 ? "−" : ""}
                {formatEuros(Math.abs(r.value))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className={`mt-2 flex items-baseline justify-between gap-3 border-t border-line pt-3 font-semibold ${left < 0 ? "text-loss" : ""}`}>
        <span>Il te reste</span>
        <span className="num text-xl">{formatEuros(left)}</span>
      </p>
    </div>
  );
}

/** Les mois qui viennent, en une phrase et un graphique, avec l'épargne en bas. */
function Ahead({ projection }: { projection: MonthBudget[] }) {
  const { data, month } = useBudget();
  const next = projection[1];
  const firstShort = projection.find((m) => leftToSpend(m) < 0);
  const { latest, points } = useMemo(() => projectSavings(data, month, { horizon: 12, history: 0 }), [data, month]);
  const savedNow = points.findLast((p) => p.month <= month)?.amount ?? latest?.amount_cents ?? 0;

  return (
    <>
      <p className="-mt-2 mb-6 text-sm text-ink-soft">
        {firstShort
          ? `Attention : en ${monthName(firstShort.month)}, tu risques de manquer de ${formatEuros(-leftToSpend(firstShort))}.`
          : next
            ? `En ${monthName(next.month)}, tu devrais pouvoir dépenser ${formatEuros(leftToSpend(next))}.`
            : ""}
      </p>
      <ProjectionChart months={projection} />
      <Link href="/epargne" className="mt-5 flex items-baseline justify-between gap-3 rounded-xl bg-mist px-4 py-3 hover:bg-line">
        <span className="text-sm">De côté</span>
        <span className="num font-semibold">{formatEuros(savedNow)}</span>
      </Link>
    </>
  );
}
