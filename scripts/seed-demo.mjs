// Crée (ou recrée) un compte de démonstration sur le Supabase LOCAL, avec des données d'exemple.
// Usage : node --env-file=.env.local scripts/seed-demo.mjs
import { createClient } from "@supabase/supabase-js";

export const DEMO_EMAIL = "demo@budget.test";
export const DEMO_PASSWORD = "demo-399574371c32";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url?.includes("127.0.0.1") && !url?.includes("localhost")) {
  throw new Error("Ce script ne tourne que contre le Supabase local.");
}
const sb = createClient(url, key, { auth: { persistSession: false } });

async function session() {
  const signIn = await sb.auth.signInWithPassword({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
  if (!signIn.error) return;
  const signUp = await sb.auth.signUp({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
  if (signUp.error) throw signUp.error;
}

function must({ data, error }) {
  if (error) throw error;
  return data;
}

await session();

// On repart d'une page blanche (les surcharges partent en cascade).
for (const t of ["recurring_items", "vouchers", "wishlist_items", "unexpected_expenses", "user_settings"]) {
  // La RLS limite la suppression aux lignes du compte de démo.
  must(await sb.from(t).delete().not("user_id", "is", null));
}

const items = must(
  await sb
    .from("recurring_items")
    .insert([
      { kind: "income", label: "Salaire", amount_cents: 165000, start_month: "2026-09" },
      { kind: "income", label: "CAF", amount_cents: 21000, start_month: "2026-09" },
      { kind: "income", label: "Prime d'activité", amount_cents: 18000, start_month: "2026-09" },
      { kind: "expense", label: "Loyer", amount_cents: 69000, start_month: "2026-09" },
      { kind: "expense", label: "Courses", amount_cents: 32000, start_month: "2026-09" },
      { kind: "expense", label: "Transports", amount_cents: 7500, start_month: "2026-09" },
      { kind: "expense", label: "Électricité", amount_cents: 6200, start_month: "2026-09" },
      { kind: "expense", label: "Téléphone et box", amount_cents: 3500, start_month: "2026-09" },
      { kind: "expense", label: "Assurance habitation", amount_cents: 2400, start_month: "2026-09" },
      { kind: "expense", label: "Streaming musique", amount_cents: 1199, start_month: "2026-09" },
      { kind: "expense", label: "Salle de sport", amount_cents: 2990, start_month: "2026-09", end_month: "2027-02" },
    ])
    .select("id,label"),
);
const id = (label) => items.find((i) => i.label === label).id;

must(
  await sb.from("month_overrides").insert([
    // Révision du loyer à partir de janvier.
    { item_id: id("Loyer"), month: "2027-01", scope: "onward", amount_cents: 70500 },
    // Courses plus lourdes en décembre (fêtes).
    { item_id: id("Courses"), month: "2026-12", scope: "month", amount_cents: 40000 },
  ]),
);

must(
  await sb.from("vouchers").insert([
    { store: "Fnac", amount_cents: 3000, expires_on: "2026-12-10" },
    { store: "Decathlon", amount_cents: 2000, expires_on: "2027-03-31" },
    { store: "Sephora", amount_cents: 1500, expires_on: "2026-10-31" },
  ]),
);

must(
  await sb.from("wishlist_items").insert([
    { name: "Casque à réduction de bruit", price_cents: 12900, store: "Fnac", status: "planned", target_month: "2026-12" },
    { name: "Vélo d'occasion", price_cents: 34000, store: "Decathlon", status: "wish" },
    { name: "Veste d'hiver", price_cents: 8900, store: "Zalando", status: "wish" },
    { name: "Week-end à Lyon", price_cents: 26000, status: "wish" },
  ]),
);

must(
  await sb.from("unexpected_expenses").insert([
    { spent_on: "2026-11-04", label: "Pharmacie", amount_cents: 1840, category: "santé" },
    { spent_on: "2026-11-19", label: "Réparation vélo", amount_cents: 4500, category: "autre" },
    { spent_on: "2026-11-22", label: "Cadeau d'anniversaire", amount_cents: 3500, category: "cadeau" },
  ]),
);

const { data: auth } = await sb.auth.getUser();
must(await sb.from("user_settings").upsert({ user_id: auth.user.id, contingency_monthly_cents: 10000 }));

console.log(`Compte de démo prêt : ${DEMO_EMAIL} (mot de passe dans scripts/seed-demo.mjs)`);
