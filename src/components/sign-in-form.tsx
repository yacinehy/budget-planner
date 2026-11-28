"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase/client";

type Mode = "signin" | "signup";

const ERRORS: Record<string, string> = {
  invalid_credentials: "E-mail ou mot de passe incorrect.",
  user_already_exists: "Un compte existe déjà avec cet e-mail. Connecte-toi.",
  weak_password: "Mot de passe trop court : 8 caractères minimum.",
  email_not_confirmed: "Confirme ton e-mail avant de te connecter.",
};

export function SignInForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const auth = getSupabase().auth;
    const { data, error: err } =
      mode === "signin"
        ? await auth.signInWithPassword({ email, password })
        : await auth.signUp({ email, password });
    setBusy(false);
    if (err) {
      setError(ERRORS[err.code ?? ""] ?? err.message);
      return;
    }
    if (!data.session) {
      setError("Compte créé. Ouvre le lien reçu par e-mail pour l'activer, puis connecte-toi.");
      setMode("signin");
      return;
    }
    router.replace("/");
  }

  const isSignup = mode === "signup";

  return (
    <form onSubmit={submit} className="space-y-6" noValidate={false}>
      <div>
        <h2 className="display text-5xl">{isSignup ? "Créer mon carnet" : "Ouvrir mon carnet"}</h2>
        <p className="mt-2 text-ink-soft">
          {isSignup ? "Un e-mail et un mot de passe suffisent." : "Connecte-toi pour retrouver ton budget."}
        </p>
      </div>

      <div>
        <label htmlFor="email" className="eyebrow mb-1 block text-ink-soft">
          E-mail
        </label>
        <input id="email" type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <label htmlFor="password" className="eyebrow mb-1 block text-ink-soft">
          Mot de passe
        </label>
        <input
          id="password"
          type="password"
          autoComplete={isSignup ? "new-password" : "current-password"}
          minLength={8}
          required
          className="field"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>

      {error && (
        <p role="alert" className="border-l-4 border-stamp-ink pl-3 font-semibold text-stamp-ink">
          {error}
        </p>
      )}

      <button type="submit" className="btn w-full" disabled={busy}>
        {busy ? "Un instant…" : isSignup ? "Créer mon compte" : "Me connecter"}
      </button>

      <p className="text-center text-sm">
        {isSignup ? "Déjà un compte ?" : "Pas encore de compte ?"}{" "}
        <button
          type="button"
          className="font-semibold underline underline-offset-4"
          onClick={() => {
            setMode(isSignup ? "signin" : "signup");
            setError(null);
          }}
        >
          {isSignup ? "Me connecter" : "Créer un compte"}
        </button>
      </p>
    </form>
  );
}
