import type { Metadata } from "next";
import { SignInForm } from "@/components/sign-in-form";
import { Rosette } from "@/components/rosette";

export const metadata: Metadata = { title: "Connexion · Reste à vivre" };

export default function SignInPage() {
  return (
    <div className="relative z-[1] min-h-dvh lg:grid lg:grid-cols-[minmax(24rem,42%)_1fr]">
      <aside className="note-panel grid min-h-[42dvh] place-items-center px-6 py-12 lg:min-h-dvh">
        <Rosette rotation={-12} className="pointer-events-none absolute left-1/2 top-1/2 -z-10 w-[min(120vw,38rem)] -translate-x-1/2 -translate-y-1/2" />
        <div className="text-center">
          <p className="eyebrow opacity-80">Carnet de budget</p>
          <h1 className="display mt-3 text-[clamp(4rem,17vw,8rem)]">
            Reste
            <br />à vivre
          </h1>
          <p className="mx-auto mt-5 max-w-xs opacity-85">Revenus, charges, imprévus et envies : le compte est fait pour toi.</p>
        </div>
      </aside>
      <main className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-12 sm:px-8">
        <SignInForm />
      </main>
    </div>
  );
}
