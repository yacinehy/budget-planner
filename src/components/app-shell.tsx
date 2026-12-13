"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { formatEuros } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { useMonthBudget } from "@/lib/store/use-month-budget";
import { DeleteAccount } from "./delete-account";
import { BottomTabs, MonthSwitcher, TopTabs } from "./nav";
import { QuickAdd } from "./quick-add";

export function AppShell({ children }: { children: ReactNode }) {
  const { status, error, dismissError, signOut } = useBudget();
  const { saved, simulated } = useMonthBudget();
  const pathname = usePathname();
  const [adding, setAdding] = useState(false);
  const ready = status === "ready";
  // Les envies montrent le plan en cours de test ; ailleurs, le plan enregistré.
  const shown = pathname === "/envies" ? simulated : saved;

  return (
    <div className="min-h-dvh pb-24 lg:pb-0">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-card focus:p-2">
        Aller au contenu
      </a>

      <header className="sticky top-0 z-30 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:h-20 lg:px-8">
          <Link href="/" className="display shrink-0 text-lg sm:text-xl">
            Reste à vivre<span className="text-accent">.</span>
          </Link>
          {ready && <TopTabs className="ml-4 hidden lg:block" />}
          {ready && (
            <div className="ml-auto flex items-center gap-2">
              {pathname !== "/" && (
                <p className="mr-2 hidden items-baseline gap-2 xl:flex" aria-live="polite">
                  <span className="text-sm text-ink-soft">Reste à vivre</span>
                  <span className={`num text-xl font-bold ${shown.remaining < 0 ? "text-loss" : ""}`}>{formatEuros(shown.remaining)}</span>
                </p>
              )}
              <MonthSwitcher />
              <button type="button" className="btn btn-sm min-h-11 px-3.5 sm:px-4" onClick={() => setAdding(true)} aria-haspopup="dialog">
                <span aria-hidden="true" className="text-lg leading-none">
                  +
                </span>
                <span className="sr-only sm:not-sr-only">Ajouter</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <main id="contenu" className="@container mx-auto w-full max-w-7xl px-4 pb-10 pt-2 sm:px-6 lg:px-8 lg:pt-4">
        {!ready && status === "loading" && <p className="py-16 text-ink-soft">Chargement de ton budget…</p>}
        {ready && children}
        {status === "error" && (
          <p className="card p-5 text-loss">Impossible de charger tes données. Vérifie que Supabase tourne, puis recharge la page.</p>
        )}
        {ready && (
          <footer className="mt-16 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-6 text-sm">
            <Link href="/calculette" className="link">
              Calculette libre
            </Link>
            <button type="button" onClick={signOut} className="text-ink-soft hover:text-ink">
              Se déconnecter
            </button>
            <DeleteAccount />
          </footer>
        )}
      </main>

      {ready && <BottomTabs className="lg:hidden" />}
      {ready && <QuickAdd open={adding} onClose={() => setAdding(false)} />}

      {error && (
        <div role="alert" className="card fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-xl items-start gap-3 p-4 text-loss lg:bottom-4">
          <p className="flex-1 text-sm font-semibold">{error}</p>
          <button type="button" onClick={dismissError} className="text-sm font-bold underline">
            Fermer
          </button>
        </div>
      )}
    </div>
  );
}
