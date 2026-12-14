"use client";

import { useState } from "react";
import { formatEuros, formatMonth, formatMonthShort, leftToSpend, type MonthBudget } from "@/lib/budget";

/**
 * Ce qu'on pourra dépenser chaque mois (même chiffre que l'accueil), en colonnes de part et d'autre de zéro.
 * Le premier mois (celui affiché) est en bleu plein, les suivants en bleu pâle, un découvert en rouge.
 */
export function ProjectionChart({ months, height = 180 }: { months: MonthBudget[]; height?: number }) {
  const [active, setActive] = useState<number | null>(null);
  const values = months.map(leftToSpend);
  const maxPos = Math.max(0, ...values);
  const maxNeg = Math.max(0, ...values.map((v) => -v));
  const range = Math.max(1, maxPos + maxNeg);
  const zero = (maxPos / range) * 100; // position de la ligne zéro depuis le haut, en %

  return (
    <div>
      <ol className="grid gap-2" style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }}>
        {months.map((m, i) => {
          const value = values[i];
          const neg = value < 0;
          const size = (Math.abs(value) / range) * 100;
          const tone = neg ? "bg-loss" : i === 0 ? "bg-accent" : "bg-accent/25 group-hover:bg-accent/45";
          return (
            <li key={m.month} className="flex flex-col items-center">
              <button
                type="button"
                className="group relative w-full rounded-lg"
                style={{ height }}
                aria-label={`${formatMonth(m.month)} : ${formatEuros(value)}`}
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                <span
                  className={`absolute left-1/2 w-full max-w-6 -translate-x-1/2 transition-all duration-700 ease-[var(--ease-ink)] ${tone} ${neg ? "rounded-b-md" : "rounded-t-md"}`}
                  style={neg ? { top: `${zero}%`, height: `${size}%` } : { top: `${zero - size}%`, height: `${size}%` }}
                />
                <span className="absolute inset-x-0 h-px bg-line-strong" style={{ top: `${zero}%` }} />
                {active === i && (
                  <span className="card pointer-events-none absolute -top-2 left-1/2 z-10 w-max -translate-x-1/2 -translate-y-full rounded-lg px-2.5 py-1.5 text-left">
                    <span className="block text-xs capitalize text-ink-soft">{formatMonth(m.month)}</span>
                    <span className={`num block font-bold ${neg ? "text-loss" : ""}`}>{formatEuros(value)}</span>
                  </span>
                )}
              </button>
              <span className={`mt-2 text-xs ${i === 0 ? "font-semibold text-ink" : "text-ink-soft"}`}>{formatMonthShort(m.month)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
