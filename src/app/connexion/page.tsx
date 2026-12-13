import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/components/sign-in-form";

export const metadata: Metadata = { title: "Connexion · Reste à vivre" };

export default function SignInPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-md">
        <p className="display mb-6 text-center text-2xl">
          Reste à vivre<span className="text-accent">.</span>
        </p>
        <div className="card p-6 sm:p-8">
          {/* Le formulaire lit ?erreur= dans l'adresse : il attend le navigateur. */}
          <Suspense>
            <SignInForm />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-sm text-ink-soft">Revenus, charges, dépenses et envies : le compte est fait pour toi. Tes données ne sont visibles que par toi.</p>
      </div>
    </main>
  );
}
