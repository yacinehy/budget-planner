"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { addMonths, formatMonth, formatMonthShort } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";

/** Les cinq écrans de l'appli. Tout le reste est rangé dedans. */
const TABS = [
  { href: "/", label: "Accueil" },
  { href: "/mouvements", label: "Mouvements" },
  { href: "/budget", label: "Budget" },
  { href: "/epargne", label: "Épargne" },
  { href: "/envies", label: "Envies" },
] as const;

function useCurrent() {
  const pathname = usePathname();
  return (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
}

export function TopTabs({ className = "" }: { className?: string }) {
  const isCurrent = useCurrent();
  return (
    <nav aria-label="Écrans" className={className}>
      <ul className="card flex gap-1 rounded-full p-1">
        {TABS.map((t) => (
          <li key={t.href}>
            <Link href={t.href} className="tab" aria-current={isCurrent(t.href) ? "page" : undefined}>
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function BottomTabs({ className = "" }: { className?: string }) {
  const isCurrent = useCurrent();
  return (
    <nav aria-label="Écrans" className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md ${className}`}>
      <ul className="mx-auto grid max-w-lg grid-cols-[1fr_1.3fr_1fr_1fr_1fr] gap-1">
        {TABS.map((t) => (
          <li key={t.href}>
            <Link href={t.href} className="bottom-tab" aria-current={isCurrent(t.href) ? "page" : undefined}>
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function MonthSwitcher() {
  const { month, setMonth, data } = useBudget();
  const prev = addMonths(month, -1);
  // Avant la situation de départ, il n'y a rien à montrer.
  const atStart = data.start !== null && month <= data.start.month;
  const next = addMonths(month, 1);
  return (
    <div className="card flex items-center rounded-full p-1" role="group" aria-label="Mois affiché">
      <button
        type="button"
        onClick={() => setMonth(prev)}
        disabled={atStart}
        className="grid size-9 place-content-center rounded-full text-xl text-ink-soft hover:bg-mist hover:text-ink disabled:pointer-events-none disabled:opacity-30"
        aria-label={atStart ? "Pas de mois avant ton mois de départ" : `Mois précédent (${formatMonth(prev)})`}
      >
        ‹
      </button>
      <span aria-live="polite" className="min-w-[5.5rem] px-1 text-center text-sm font-semibold capitalize sm:min-w-32">
        <span className="sm:hidden">
          {formatMonthShort(month)} {month.slice(2, 4)}
        </span>
        <span className="hidden sm:inline">{formatMonth(month)}</span>
      </span>
      <button type="button" onClick={() => setMonth(next)} className="grid size-9 place-content-center rounded-full text-xl text-ink-soft hover:bg-mist hover:text-ink" aria-label={`Mois suivant (${formatMonth(next)})`}>
        ›
      </button>
    </div>
  );
}
