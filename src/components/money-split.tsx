import Link from "next/link";
import { formatEuros, type MonthBudget } from "@/lib/budget";

interface Part {
  key: string;
  label: string;
  value: number;
  color: string;
  href: string;
}

/** Ce que deviennent les entrées du mois : une barre découpée, puis la légende chiffrée. */
export function MoneySplit({ budget }: { budget: MonthBudget }) {
  const income = budget.income + budget.oneOffIncome;
  const wishesNet = Math.max(0, budget.wishes - budget.vouchers);
  const parts: Part[] = [
    { key: "charges", label: "Charges fixes", value: budget.expenses, color: "var(--color-cat-charges)", href: "/budget" },
    { key: "pockets", label: "Pockets", value: budget.pocketsAllocated, color: "var(--color-cat-pockets)", href: "/budget#pockets" },
    { key: "depenses", label: "Dépenses", value: budget.unexpectedCharged, color: "var(--color-cat-depenses)", href: "/mouvements" },
    { key: "envies", label: "Envies", value: wishesNet, color: "var(--color-cat-envies)", href: "/envies" },
    { key: "epargne", label: "Épargne", value: budget.savings, color: "var(--color-cat-epargne)", href: "/epargne" },
    { key: "reste", label: "Reste à vivre", value: Math.max(0, budget.remaining), color: "var(--color-accent)", href: "/" },
  ];
  const shown = parts.filter((p) => p.value > 0);
  const total = Math.max(1, shown.reduce((a, p) => a + p.value, 0));
  const over = budget.remaining < 0;

  return (
    <div className="@container">
      <p className="text-sm text-ink-soft">
        Sur <span className="num text-base font-semibold text-ink">{formatEuros(income)}</span> {budget.opening !== null ? " de départ" : <> d&apos;entrées ce mois-ci</>}
        {budget.carryIn > 0 && (
          <>
            {" "}
            et <span className="num text-base font-semibold text-ink">{formatEuros(budget.carryIn)}</span> reportés du mois dernier
          </>
        )}
        {over && (
          <>
            , il manque <span className="num text-base font-semibold text-loss">{formatEuros(-budget.remaining)}</span>
          </>
        )}
        .
      </p>

      <div className="mt-4 flex h-7 gap-0.5 overflow-hidden rounded-md" aria-hidden="true">
        {shown.map((p) => (
          <div
            key={p.key}
            className="h-full transition-[flex-grow] duration-700 ease-[var(--ease-ink)] first:rounded-l-md last:rounded-r-md"
            style={{ flexGrow: p.value, flexBasis: 0, background: p.color }}
          />
        ))}
      </div>

      <ul className="mt-5 grid gap-x-8 @xl:grid-cols-2">
        {parts.map((p) => (
          <li key={p.key}>
            <Link href={p.href} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-mist">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} aria-hidden="true" />
              <span className="flex-1 truncate">{p.label}</span>
              <span className="num font-semibold">{formatEuros(p.value)}</span>
              <span className="w-10 text-right text-sm text-ink-soft">{Math.round((p.value / total) * 100)} %</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
