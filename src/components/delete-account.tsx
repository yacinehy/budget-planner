"use client";

import { useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useBudget } from "@/lib/store/budget-store";

/** Supprimer son compte et toutes ses données, en deux temps pour éviter un clic malheureux. */
export function DeleteAccount() {
  const { signOut } = useBudget();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    const { error: err } = await getSupabase().rpc("delete_my_account");
    if (err) {
      setBusy(false);
      return setError(`Suppression impossible : ${err.message}`);
    }
    await signOut();
  }

  if (!open) {
    return (
      <button type="button" className="text-ink-soft hover:text-loss" onClick={() => setOpen(true)}>
        Supprimer mon compte
      </button>
    );
  }
  return (
    <div className="editor w-full max-w-lg space-y-3 text-sm">
      <p className="font-semibold text-ink">Supprimer ton compte efface définitivement toutes tes données : revenus, charges, mouvements, épargne, envies.</p>
      <p className="text-ink-soft">Rien ne pourra être récupéré. Tape SUPPRIMER pour confirmer.</p>
      <input className="field" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Tape SUPPRIMER pour confirmer" autoComplete="off" />
      {error && <p className="font-semibold text-loss">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-danger btn-sm" disabled={busy || typed.trim().toUpperCase() !== "SUPPRIMER"} onClick={remove}>
          {busy ? "Suppression…" : "Supprimer définitivement"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
          Annuler
        </button>
      </div>
    </div>
  );
}
