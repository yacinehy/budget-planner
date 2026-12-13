import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/new-password-form";

export const metadata: Metadata = { title: "Nouveau mot de passe · Reste à vivre" };

export default function NewPasswordPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-md">
        <p className="display mb-6 text-center text-2xl">
          Reste à vivre<span className="text-accent">.</span>
        </p>
        <div className="card p-6 sm:p-8">
          <NewPasswordForm />
        </div>
      </div>
    </main>
  );
}
