"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { addMonths, formatAmount, formatEuros, formatMonth, type MonthBudget } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { AnimatedAmount } from "./animated-amount";
import { Rosette } from "./rosette";

interface Term {
  href: string;
  label: string;
  op: "" | "−" | "+" | "=";
  value: number;
  note?: string;
}

function termsOf(b: MonthBudget): Term[] {
  const usesContingency = b.contingency > b.unexpectedSpent;
  return [
    { href: "/revenus", label: "Revenus", op: "", value: b.income },
    { href: "/charges", label: "Charges", op: "−", value: b.expenses },
    {
      href: "/imprevus",
      label: "Imprévus",
      op: "−",
      value: b.unexpectedCharged,
      note: usesContingency ? "provision" : "réels",
    },
    { href: "/envies", label: "Envies", op: "−", value: b.wishes },
    { href: "/bons", label: "Bons", op: "+", value: b.vouchers },
  ];
}

/** Le menu est la formule elle-même : chaque terme mène à son écran. */
export function Formula({ budget, layout }: { budget: MonthBudget; layout: "column" | "strip" }) {
  const pathname = usePathname();
  const terms = termsOf(budget);

  if (layout === "strip") {
    return (
      <nav aria-label="Écrans du budget" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
        <ol className="flex min-w-max items-stretch gap-1 pb-1">
          {terms.map((t) => (
            <li key={t.href} className="flex items-center gap-1">
              {t.op && <span aria-hidden="true" className="num px-0.5 text-xl font-bold opacity-70">{t.op}</span>}
              <Link
                href={t.href}
                aria-current={pathname === t.href ? "page" : undefined}
                className="formula-term flex flex-col px-1.5 py-1"
              >
                <span className="formula-label eyebrow">{t.label}</span>
                <span className="num text-lg font-bold">{formatAmount(t.value)}</span>
              </Link>
            </li>
          ))}
          <li className="flex items-center gap-1">
            <span aria-hidden="true" className="num px-0.5 text-xl font-bold opacity-70">=</span>
            <Link
              href="/"
              aria-current={pathname === "/" ? "page" : undefined}
              className="formula-term flex flex-col px-1.5 py-1"
            >
              <span className="formula-label eyebrow">Simulation</span>
              <span className="num text-lg font-bold">{formatAmount(budget.remaining)}</span>
            </Link>
          </li>
        </ol>
      </nav>
    );
  }

  return (
    <nav aria-label="Écrans du budget">
      <ol className="text-[1.05rem]">
        {terms.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              aria-current={pathname === t.href ? "page" : undefined}
              className="formula-term grid grid-cols-[1.4rem_1fr_auto] items-baseline gap-2 border-b border-[color-mix(in_srgb,var(--panel-line)_30%,transparent)] py-2 hover:bg-white/5"
            >
              <span aria-hidden="true" className="num text-xl font-bold opacity-70">{t.op || " "}</span>
              <span>
                <span className="formula-label font-semibold">{t.label}</span>
                {t.note && <span className="ml-2 text-xs opacity-70">{t.note}</span>}
              </span>
              <span className="num text-2xl font-bold">{formatAmount(t.value)}</span>
            </Link>
          </li>
        ))}
        <li>
          <Link
            href="/"
            aria-current={pathname === "/" ? "page" : undefined}
            className="formula-term grid grid-cols-[1.4rem_1fr_auto] items-baseline gap-2 py-2.5 hover:bg-white/5"
          >
            <span aria-hidden="true" className="num text-xl font-bold opacity-70">=</span>
            <span className="formula-label justify-self-start font-semibold">Simulation</span>
            <span className="num text-2xl font-bold">{formatAmount(budget.remaining)}</span>
          </Link>
        </li>
      </ol>
    </nav>
  );
}

export function MonthSwitcher({ compact = false }: { compact?: boolean }) {
  const { month, setMonth } = useBudget();
  const label = formatMonth(month);
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Mois affiché">
      <button
        type="button"
        onClick={() => setMonth(addMonths(month, -1))}
        className="grid size-10 place-content-center text-2xl hover:bg-white/10"
        aria-label={`Mois précédent (${formatMonth(addMonths(month, -1))})`}
      >
        ‹
      </button>
      <span aria-live="polite" className={`display text-center ${compact ? "min-w-28 text-lg" : "min-w-40 text-2xl"}`}>
        {label}
      </span>
      <button
        type="button"
        onClick={() => setMonth(addMonths(month, 1))}
        className="grid size-10 place-content-center text-2xl hover:bg-white/10"
        aria-label={`Mois suivant (${formatMonth(addMonths(month, 1))})`}
      >
        ›
      </button>
    </div>
  );
}

/** Le héros : le reste à vivre, posé sur la rosace. */
export function HeroAmount({ budget, saved }: { budget: MonthBudget; saved: MonthBudget }) {
  const { month } = useBudget();
  const over = budget.remaining < 0;
  const differs = budget.remaining !== saved.remaining;
  const monthName = formatMonth(month).split(" ")[0];

  return (
    <div className="relative grid place-items-center py-6 text-center lg:py-10">
      <Rosette
        rotation={(budget.remaining / 10000) * 14}
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 w-[min(118vw,34rem)] -translate-x-1/2 -translate-y-1/2 lg:w-[min(44vw,40rem)]"
      />
      <p className="eyebrow opacity-80">Reste à vivre en {monthName}</p>
      <p className="mt-3" aria-live="polite">
        <AnimatedAmount cents={budget.remaining} className="hero-amount" />
      </p>
      <div className="mt-4 min-h-10">
        {over ? (
          <span key={month} className="stamp text-xl">À découvert de {formatEuros(-budget.remaining)}</span>
        ) : (
          <p className="text-sm opacity-80">
            soit {formatEuros(Math.max(0, Math.floor(budget.remaining / daysIn(month))))} par jour
          </p>
        )}
      </div>
      {differs && (
        <p className="mt-2 text-sm">
          <span className="opacity-80">Plan enregistré :</span>{" "}
          <span className="num text-base font-bold">{formatEuros(saved.remaining)}</span>
        </p>
      )}
    </div>
  );
}

function daysIn(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}
