"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { formatEuros, leftToSpend } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { useMonthBudget } from "@/lib/store/use-month-budget";
import { BottomTabs, MonthSwitcher, TopTabs } from "./nav";
import { QuickAdd } from "./quick-add";
import { RecalibrateSheet } from "./recalibrate";
import type { MovementKind } from "./spend";

/** Ouvre la fenêtre d'ajout depuis n'importe quel écran (bouton de l'accueil, par exemple). */
const QuickAddContext = createContext<(kind?: MovementKind) => void>(() => {});
export const useQuickAdd = () => useContext(QuickAddContext);

/** Ouvre la fenêtre « Mettre à jour mon montant » depuis n'importe quel écran. */
const RecalibrateContext = createContext<() => void>(() => {});
export const useRecalibrate = () => useContext(RecalibrateContext);

export function AppShell({ children }: { children: ReactNode }) {
  const { status, error, dismissError, signOut, data } = useBudget();
  const { saved } = useMonthBudget();
  const pathname = usePathname();
  const [adding, setAdding] = useState<MovementKind | null>(null);
  const [recalibrating, setRecalibrating] = useState(false);
  const openRecalibrate = useCallback(() => setRecalibrating(true), []);
  const openQuickAdd = useCallback(
    (kind: MovementKind = "expense") => setAdding(kind),
    [],
  );
  const ready = status === "ready";
  // Pendant l'installation guidée, on n'affiche ni onglets ni chiffres : une seule chose à faire.
  const settingUp = ready && !data.start;
  const left = leftToSpend(saved);

  return (
    <QuickAddContext value={openQuickAdd}>
      <RecalibrateContext value={openRecalibrate}>
        <div className={`min-h-dvh ${settingUp ? "" : "pb-24 lg:pb-0"}`}>
          <a
            href="#contenu"
            className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-card focus:p-2"
          >
            Aller au contenu
          </a>

          <header className="sticky top-0 z-30 bg-canvas/85 backdrop-blur-md">
            <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:h-20 lg:px-8">
              <Link href="/" className="display shrink-0 text-lg sm:text-xl">
                Reste à vivre<span className="text-accent">.</span>
              </Link>
              {ready && !settingUp && (
                <TopTabs className="ml-4 hidden lg:block" />
              )}
              {ready && !settingUp && (
                <div className="ml-auto flex items-center gap-2">
                  {pathname !== "/" && (
                    <p
                      className="mr-2 hidden items-baseline gap-2 xl:flex"
                      aria-live="polite"
                    >
                      <span className="text-sm text-ink-soft">Il te reste</span>
                      <span
                        className={`num text-xl font-bold ${left < 0 ? "text-loss" : ""}`}
                      >
                        {formatEuros(left)}
                      </span>
                    </p>
                  )}
                  <MonthSwitcher />
                  <button
                    type="button"
                    className="btn btn-sm min-h-11 px-3.5 sm:px-4"
                    onClick={() => openQuickAdd()}
                    aria-haspopup="dialog"
                  >
                    <span aria-hidden="true" className="text-lg leading-none">
                      +
                    </span>
                    <span className="sr-only sm:not-sr-only">Ajouter</span>
                  </button>
                </div>
              )}
            </div>
          </header>

          <main
            id="contenu"
            className="@container mx-auto w-full max-w-7xl px-4 pb-10 pt-2 sm:px-6 lg:px-8 lg:pt-4"
          >
            {!ready && status === "loading" && (
              <p className="py-16 text-ink-soft">Chargement de ton budget…</p>
            )}
            {ready && children}
            {status === "error" && (
              <p className="card p-5 text-loss">
                Impossible de charger tes données. Vérifie ta connexion, puis
                recharge la page.
              </p>
            )}
            {ready && (
              <footer className="mt-16 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-6 text-sm">
                {!settingUp && (
                  <>
                    <Link href="/reglages" className="link">
                      Réglages
                    </Link>
                    <Link href="/calculette" className="link">
                      Calculette libre
                    </Link>
                  </>
                )}
                <button
                  type="button"
                  onClick={signOut}
                  className="text-ink-soft hover:text-ink"
                >
                  Se déconnecter
                </button>
              </footer>
            )}
          </main>

          {ready && !settingUp && <BottomTabs className="lg:hidden" />}
          {ready && !settingUp && (
            <QuickAdd kind={adding} onClose={() => setAdding(null)} />
          )}
          {ready && !settingUp && (
            <RecalibrateSheet
              open={recalibrating}
              onClose={() => setRecalibrating(false)}
            />
          )}

          {error && (
            <div
              role="alert"
              className="card fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-xl items-start gap-3 p-4 text-loss lg:bottom-4"
            >
              <p className="flex-1 text-sm font-semibold">{error}</p>
              <button
                type="button"
                onClick={dismissError}
                className="text-sm font-bold underline"
              >
                Fermer
              </button>
            </div>
          )}
        </div>
      </RecalibrateContext>
    </QuickAddContext>
  );
}
