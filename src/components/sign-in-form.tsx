"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { passwordProblems, PASSWORD_RULE } from "@/lib/auth/password";

type Mode = "signin" | "signup" | "reset";

const ERRORS: Record<string, string> = {
  invalid_credentials: "E-mail ou mot de passe incorrect.",
  email_not_confirmed: "Confirme d'abord ton e-mail : ouvre le lien reçu à l'inscription.",
  weak_password: `Mot de passe trop faible : ${PASSWORD_RULE}.`,
  over_email_send_rate_limit: "Trop d'e-mails envoyés pour le moment. Réessaie dans quelques minutes.",
  over_request_rate_limit: "Trop de tentatives. Patiente quelques minutes avant de réessayer.",
  signup_disabled: "Les inscriptions sont fermées pour le moment.",
};

const LINK_ERRORS: Record<string, string> = {
  lien: "Ce lien a expiré ou a déjà servi. Recommence depuis ce formulaire.",
};

const COPY: Record<Mode, { title: string; intro: string; submit: string }> = {
  signin: { title: "Me connecter", intro: "Connecte-toi pour retrouver ton budget.", submit: "Me connecter" },
  signup: {
    title: "Créer mon compte",
    intro: "Un e-mail et un mot de passe suffisent. Ton budget n'est visible que par toi.",
    submit: "Créer mon compte",
  },
  reset: {
    title: "Mot de passe oublié",
    intro: "Indique ton e-mail : on t'envoie un lien pour en choisir un nouveau.",
    submit: "Envoyer le lien",
  },
};

/** L'adresse où renvoient les liens reçus par e-mail (confirmation, nouveau mot de passe). */
function callbackUrl(next = "/") {
  return `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
}

export function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(LINK_ERRORS[params.get("erreur") ?? ""] ?? null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const copy = COPY[mode];

  function switchTo(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (mode === "signup") {
      const problems = passwordProblems(password);
      if (problems.length) {
        setError(`Mot de passe trop faible : il manque ${problems.join(", ")}.`);
        return;
      }
    }

    setBusy(true);
    const auth = getSupabase().auth;
    try {
      if (mode === "reset") {
        const { error: err } = await auth.resetPasswordForEmail(email, { redirectTo: callbackUrl("/nouveau-mot-de-passe") });
        if (err) return setError(ERRORS[err.code ?? ""] ?? err.message);
        // Même message qu'un compte existe ou non : on ne révèle pas qui est inscrit.
        setNotice("Si un compte existe avec cet e-mail, un lien vient d'y être envoyé. Pense à regarder dans les indésirables.");
        return;
      }

      if (mode === "signup") {
        const { data, error: err } = await auth.signUp({ email, password, options: { emailRedirectTo: callbackUrl("/") } });
        if (err) return setError(ERRORS[err.code ?? ""] ?? err.message);
        if (data.session) return router.replace("/");
        setPassword("");
        setMode("signin");
        setNotice("Presque fini : ouvre le lien qu'on vient de t'envoyer par e-mail pour activer ton compte.");
        return;
      }

      const { error: err } = await auth.signInWithPassword({ email, password });
      if (err) return setError(ERRORS[err.code ?? ""] ?? err.message);
      router.replace("/");
    } finally {
      setBusy(false);
    }
  }

  const problems = mode === "signup" && password ? passwordProblems(password) : [];

  return (
    <form onSubmit={submit} className="space-y-6">
      <div>
        <h1 className="display text-3xl">{copy.title}</h1>
        <p className="mt-2 text-ink-soft">{copy.intro}</p>
      </div>

      <div>
        <label htmlFor="email" className="label">
          E-mail
        </label>
        <input id="email" type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>

      {mode !== "reset" && (
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="password" className="label">
              Mot de passe
            </label>
            {mode === "signin" && (
              <button type="button" className="link text-sm" onClick={() => switchTo("reset")}>
                Mot de passe oublié ?
              </button>
            )}
          </div>
          <input
            id="password"
            type="password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            required
            className="field"
            value={password}
            aria-describedby={mode === "signup" ? "password-rule" : undefined}
            onChange={(e) => setPassword(e.target.value)}
          />
          {mode === "signup" && (
            <p id="password-rule" className={`mt-1.5 text-sm ${password && problems.length === 0 ? "text-gain" : "text-ink-soft"}`}>
              {password && problems.length === 0 ? "Mot de passe solide." : `${PASSWORD_RULE[0].toUpperCase()}${PASSWORD_RULE.slice(1)}.`}
            </p>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-loss-soft px-4 py-3 text-sm font-semibold text-loss">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-gain-soft px-4 py-3 text-sm font-semibold text-gain">
          {notice}
        </p>
      )}

      <button type="submit" className="btn w-full" disabled={busy}>
        {busy ? "Un instant…" : copy.submit}
      </button>

      <p className="text-center text-sm">
        {mode === "signin" ? (
          <>
            Pas encore de compte ?{" "}
            <button type="button" className="link" onClick={() => switchTo("signup")}>
              Créer un compte
            </button>
          </>
        ) : (
          <>
            {mode === "signup" ? "Déjà un compte ? " : ""}
            <button type="button" className="link" onClick={() => switchTo("signin")}>
              {mode === "signup" ? "Me connecter" : "Retour à la connexion"}
            </button>
          </>
        )}
      </p>
    </form>
  );
}
