"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { formatEuros, formatMonthShort } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { useMonthBudget } from "@/lib/store/use-month-budget";
import { Formula, HeroAmount, MonthSwitcher } from "./note-panel";

/** Vrai tant que l'élément observé est visible à l'écran. */
function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, inView] as const;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { status, error, dismissError, signOut, month } = useBudget();
  const { saved, simulated } = useMonthBudget();
  const pathname = usePathname();
  const shown = pathname === "/" ? simulated : saved;
  const ready = status === "ready";
  const over = ready && shown.remaining < 0;
  const [heroRef, heroInView] = useInView<HTMLDivElement>();

  return (
    <div className="relative z-[1] min-h-dvh lg:grid lg:grid-cols-[minmax(24rem,42%)_1fr]">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:bg-marker focus:p-2">
        Aller au contenu
      </a>

      <aside className="note-panel lg:sticky lg:top-0 lg:h-dvh" data-over={over}>
        <div className="flex h-full flex-col px-4 pb-4 pt-3 sm:px-8 lg:px-10 lg:py-8">
          <header className="flex min-h-10 items-center justify-between gap-2">
            <span className="eyebrow hidden opacity-80 sm:inline lg:hidden xl:inline">Carnet de budget</span>
            {ready && <MonthSwitcher />}
          </header>

          <div ref={heroRef} className="lg:flex lg:flex-1 lg:items-center lg:justify-center">
            {ready ? (
              <HeroAmount budget={shown} saved={saved} />
            ) : (
              <p className="py-16 text-center opacity-80">{status === "loading" ? "Ouverture du carnet…" : "Carnet indisponible"}</p>
            )}
          </div>

          {ready && (
            <>
              <div className="lg:hidden">
                <Formula budget={shown} layout="strip" />
              </div>
              <div className="hidden lg:block">
                <Formula budget={shown} layout="column" />
                <button type="button" onClick={signOut} className="mt-6 text-sm underline underline-offset-4 opacity-80 hover:opacity-100">
                  Se déconnecter
                </button>
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Sur mobile, le montant reste visible quand le panneau sort de l'écran. */}
      <div
        aria-hidden={heroInView}
        className={`note-panel fixed inset-x-0 top-0 z-40 flex items-center justify-between px-4 py-2.5 transition-transform duration-300 lg:hidden ${heroInView || !ready ? "-translate-y-full" : "translate-y-0"}`}
        data-over={over}
      >
        <span className="eyebrow opacity-80">Reste · {ready && formatMonthShort(month)}</span>
        <Link href="/" tabIndex={heroInView ? -1 : 0} className="num text-2xl font-extrabold">
          {formatEuros(shown.remaining)}
        </Link>
      </div>

      <main id="contenu" className="@container mx-auto w-full max-w-3xl px-4 pb-24 pt-8 sm:px-8 lg:px-14 lg:pt-14">
        {ready && children}
        {status === "error" && (
          <p className="border-l-4 border-stamp-ink pl-3 text-stamp-ink">
            Impossible de charger tes données. Vérifie que Supabase tourne, puis recharge la page.
          </p>
        )}
        <div className="mt-16 lg:hidden">
          <button type="button" onClick={signOut} className="text-sm underline underline-offset-4">
            Se déconnecter
          </button>
        </div>
      </main>

      {error && (
        <div role="alert" className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-xl items-start gap-3 border-2 border-stamp-ink bg-paper p-3 text-stamp-ink shadow-[4px_4px_0_var(--color-ink)]">
          <p className="flex-1 text-sm font-semibold">{error}</p>
          <button type="button" onClick={dismissError} className="text-sm font-bold underline">
            Fermer
          </button>
        </div>
      )}
    </div>
  );
}
