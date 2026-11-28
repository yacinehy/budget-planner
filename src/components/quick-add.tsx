"use client";

import { useEffect, useRef, useState } from "react";
import { MovementForm, type MovementKind } from "./spend";

/** Fenêtre « + Ajouter », accessible depuis tous les écrans : une dépense ou une rentrée en deux champs. */
export function QuickAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [done, setDone] = useState<MovementKind | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // showModal donne le focus au premier élément (le choix Dépense/Rentrée) : on va droit au libellé.
      dialog.querySelector<HTMLInputElement>("input:not([type=radio])")?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(null), 2200);
    return () => clearTimeout(t);
  }, [done]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="ajout-titre"
      onClose={onClose}
      // Un clic sur le voile (hors du contenu) ferme la fenêtre.
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id="ajout-titre" className="display text-2xl">
            Ajouter un mouvement
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Fermer
          </button>
        </div>
        {open && <MovementForm autoFocus layout="stacked" onAdded={(_, kind) => setDone(kind)} />}
        <p role="status" className="mt-3 min-h-6 text-sm font-semibold text-gain">
          {done === "expense" && "Dépense notée, ton reste à vivre est à jour."}
          {done === "income" && "Rentrée notée, ton reste à vivre est à jour."}
        </p>
      </div>
    </dialog>
  );
}
