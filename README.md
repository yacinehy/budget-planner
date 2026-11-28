# Reste à vivre

Planificateur de budget mensuel : revenus, charges, imprévus, bons d'achat, wishlist et simulation.
Voir `CLAUDE.md` pour le cahier des charges.

## Lancer en local

Prérequis : Node 20+, Docker Desktop démarré.

```bash
npm install
npx supabase start          # base Postgres + auth en local (ports 5532x)
npm run dev                 # http://localhost:3000
```

`.env.local` contient l'URL et la clé publique du Supabase local (`npx supabase status` les réaffiche).

Compte de démo prérempli (identifiants dans `scripts/seed-demo.mjs`) :

```bash
node --env-file=.env.local scripts/seed-demo.mjs
```

Le script remet le compte de démo à zéro à chaque lancement.

## Vérifier

```bash
npm test            # module de calcul (src/lib/budget)
npm run typecheck
npm run lint
```

## Organisation

- `supabase/migrations/` : schéma, contraintes et RLS (chaque table a un `user_id`).
- `src/lib/budget/` : calcul pur et testé (surcharges, étalement, bons, reste à vivre).
- `src/lib/store/` : chargement des données et mises à jour optimistes côté navigateur.
- `src/components/screens/` : un fichier par écran.
- `src/proxy.ts` : rafraîchit la session et protège les pages.

Les ports Supabase sont décalés en 5532x parce que le 54321 est déjà pris sur cette machine.

## Passer sur un Supabase hébergé

1. Crée un projet sur supabase.com.
2. `npx supabase link --project-ref <ref>` puis `npx supabase db push`.
3. Remplace l'URL et la clé dans `.env.local` (Project Settings → API).
