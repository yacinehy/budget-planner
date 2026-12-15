// Crée (ou recrée) un compte de démonstration sur le Supabase LOCAL, avec des données d'exemple
// datées par rapport à aujourd'hui : l'appli a toujours l'air « en cours de mois ».
//
// Usage : npm run seed:demo        (équivaut à node --env-file=.env.local scripts/seed-demo.mjs)
// Le mot de passe se règle avec DEMO_PASSWORD (sinon « demo-local-only », valable pour un compte local seulement).
import { createClient } from "@supabase/supabase-js";

export const DEMO_EMAIL = "demo@budget.test";
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "demo-local-only";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url?.includes("127.0.0.1") && !url?.includes("localhost")) {
  throw new Error("Ce script ne tourne que contre le Supabase local.");
}
const sb = createClient(url, key, { auth: { persistSession: false } });

// ───────── Dates relatives à aujourd'hui ─────────

const PAYDAY = 25;
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return iso(d);
};
const addMonths = (month, delta) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
const today = new Date();
// Mois de budget en cours : à partir du jour de paie, on vit sur le mois suivant.
const thisMonth = today.getDate() >= PAYDAY ? addMonths(iso(today).slice(0, 7), 1) : iso(today).slice(0, 7);
const lastDayOf = (month) => {
  const [y, m] = month.split("-").map(Number);
  return iso(new Date(y, m, 0));
};

// ───────── Session ─────────

async function session() {
  const signIn = await sb.auth.signInWithPassword({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
  if (!signIn.error) return;
  const signUp = await sb.auth.signUp({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
  if (signUp.error) {
    throw new Error(
      `Connexion au compte de démo impossible (${signIn.error.message}). Le compte existe peut-être avec un autre mot de passe : relance avec DEMO_PASSWORD=…`,
    );
  }
}

function must({ data, error }) {
  if (error) throw error;
  return data;
}

await session();

// On repart d'une page blanche (les surcharges partent en cascade).
for (const t of ["recurring_items", "vouchers", "wishlist_items", "unexpected_expenses", "one_off_incomes", "savings_balances", "user_settings", "scratch_entries", "scratch_sheets"]) {
  // La RLS limite la suppression aux lignes du compte de démo.
  must(await sb.from(t).delete().not("user_id", "is", null));
}

const first = addMonths(thisMonth, -3);
const items = must(
  await sb
    .from("recurring_items")
    .insert([
      { kind: "income", label: "Salaire", amount_cents: 165000, start_month: first },
      { kind: "income", label: "CAF", amount_cents: 21000, start_month: first },
      { kind: "income", label: "Prime d'activité", amount_cents: 18000, start_month: first },
      { kind: "expense", label: "Loyer", amount_cents: 69000, start_month: first },
      { kind: "expense", label: "Électricité", amount_cents: 6200, start_month: first },
      { kind: "expense", label: "Téléphone et box", amount_cents: 3500, start_month: first },
      { kind: "expense", label: "Assurance habitation", amount_cents: 2400, start_month: first },
      { kind: "expense", label: "Streaming musique", amount_cents: 1199, start_month: first },
      { kind: "expense", label: "Salle de sport", amount_cents: 2990, start_month: first, end_month: addMonths(thisMonth, 3) },
      { kind: "saving", label: "Livret A", amount_cents: 15000, start_month: first },
      // Une enveloppe vaut pour un mois précis, sans récurrence.
      { kind: "pocket", label: "Week-end à Lyon", amount_cents: 15000, start_month: thisMonth, end_month: thisMonth },
    ])
    .select("id,label"),
);
const id = (label) => items.find((i) => i.label === label).id;

must(
  await sb.from("month_overrides").insert([
    // Révision du loyer à partir du mois prochain.
    { item_id: id("Loyer"), month: addMonths(thisMonth, 1), scope: "onward", amount_cents: 70500 },
  ]),
);

must(
  await sb.from("vouchers").insert([
    // Un bon qui expire bientôt (l'accueil le signale), un autre valable longtemps, un déjà périmé.
    { store: "Fnac", amount_cents: 3000, expires_on: daysAgo(-11) },
    { store: "Decathlon", amount_cents: 2000, expires_on: lastDayOf(addMonths(thisMonth, 3)) },
    { store: "Sephora", amount_cents: 1500, expires_on: daysAgo(40) },
  ]),
);

must(
  await sb.from("wishlist_items").insert([
    { name: "Casque à réduction de bruit", price_cents: 12900, store: "Fnac", status: "planned", target_month: thisMonth },
    { name: "Vélo d'occasion", price_cents: 34000, store: "Decathlon", status: "wish" },
    { name: "Veste d'hiver", price_cents: 8900, store: "Zalando", status: "wish" },
    { name: "Week-end à Rome", price_cents: 26000, status: "wish" },
  ]),
);

// Le point de départ : il y a 12 jours, il restait 980 € pour finir le mois ; depuis, quelques dépenses.
const startDate = daysAgo(12);
must(
  await sb.from("unexpected_expenses").insert([
    { spent_on: daysAgo(11), label: "Carrefour", amount_cents: 6430, category: "autre" },
    { spent_on: daysAgo(9), label: "Marché", amount_cents: 2380, category: "autre" },
    { spent_on: daysAgo(8), label: "Restaurant", amount_cents: 3800, category: "autre" },
    { spent_on: daysAgo(7), label: "Pharmacie", amount_cents: 1840, category: "santé" },
    { spent_on: daysAgo(5), label: "Plein d'essence", amount_cents: 5240, category: "autre" },
    { spent_on: daysAgo(4), label: "Monoprix", amount_cents: 5815, category: "autre" },
    { spent_on: daysAgo(2), label: "Cinéma", amount_cents: 2400, category: "autre" },
    { spent_on: daysAgo(1), label: "Boulangerie", amount_cents: 420, category: "autre" },
  ]),
);

must(
  await sb.from("one_off_incomes").insert([
    { received_on: daysAgo(10), label: "Remboursement Sécu", amount_cents: 2450 },
    { received_on: daysAgo(6), label: "Vente Vinted", amount_cents: 3500 },
  ]),
);

// L'épargne : quatre relevés mensuels, le dernier d'aujourd'hui.
must(
  await sb.from("savings_balances").insert([
    { noted_on: lastDayOf(addMonths(thisMonth, -4)), amount_cents: 182000 },
    { noted_on: lastDayOf(addMonths(thisMonth, -3)), amount_cents: 197000 },
    { noted_on: lastDayOf(addMonths(thisMonth, -2)), amount_cents: 205500 },
    { noted_on: iso(today), amount_cents: 221000 },
  ]),
);

// Calculette libre : 1 500 € disponibles, quelques sorties et une entrée.
const { data: auth } = await sb.auth.getUser();
must(await sb.from("scratch_sheets").upsert({ user_id: auth.user.id, starting_cents: 150000 }));
must(
  await sb.from("scratch_entries").insert([
    { kind: "out", label: "Réparation vélo", amount_cents: 4500 },
    { kind: "out", label: "Cadeau d'anniversaire", amount_cents: 3500 },
    { kind: "in", label: "Remboursement mutuelle", amount_cents: 6000 },
  ]),
);

must(
  await sb.from("user_settings").upsert({
    user_id: auth.user.id,
    contingency_monthly_cents: 10000,
    pay_day: PAYDAY,
    carry_from: thisMonth,
    start_month: thisMonth,
    start_date: startDate,
    start_amount_cents: 98000,
  }),
);

console.log(`Compte de démo prêt : ${DEMO_EMAIL} (mot de passe : DEMO_PASSWORD, ou « demo-local-only » par défaut)`);
