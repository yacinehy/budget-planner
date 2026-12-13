"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { passwordProblems, PASSWORD_RULE } from "@/lib/auth/password";
import { getSupabase } from "@/lib/supabase/client";

/** Après le lien « mot de passe oublié » : on est connecté le temps de choisir un nouveau mot de passe. */
export function NewPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const problems = password ? passwordProblems(password) : [];

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (passwordProblems(password).length) return setError(`Mot de passe trop faible : ${PASSWORD_RULE}.`);
    if (password !== confirm) return setError("Les deux mots de passe ne sont pas identiques.");
    setBusy(true);
    const { error: err } = await getSupabase().auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(err.code === "same_password" ? "Choisis un mot de passe différent de l'ancien." : err.message);
    router.replace("/");
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div>
        <h1 className="display text-3xl">Nouveau mot de passe</h1>
        <p className="mt-2 text-ink-soft">Choisis-en un que tu n&apos;utilises nulle part ailleurs.</p>
      </div>
      <div>
        <label htmlFor="new-password" className="label">
          Nouveau mot de passe
        </label>
        <input id="new-password" type="password" autoComplete="new-password" required className="field" value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="new-password-rule" />
        <p id="new-password-rule" className={`mt-1.5 text-sm ${password && problems.length === 0 ? "text-gain" : "text-ink-soft"}`}>
          {password && problems.length === 0 ? "Mot de passe solide." : `${PASSWORD_RULE[0].toUpperCase()}${PASSWORD_RULE.slice(1)}.`}
        </p>
      </div>
      <div>
        <label htmlFor="confirm-password" className="label">
          Confirme-le
        </label>
        <input id="confirm-password" type="password" autoComplete="new-password" required className="field" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-loss-soft px-4 py-3 text-sm font-semibold text-loss">
          {error}
        </p>
      )}
      <button type="submit" className="btn w-full" disabled={busy}>
        {busy ? "Un instant…" : "Enregistrer et continuer"}
      </button>
    </form>
  );
}
