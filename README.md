# Reste à vivre

Planificateur de budget mensuel : ce qu'il me reste à vivre ce mois-ci, après revenus, charges, dépenses, épargne et envies.
Voir `CLAUDE.md` pour le cahier des charges.

## Les écrans

- **Accueil** : le reste à vivre, les chiffres clés, où part l'argent, les 6 prochains mois, les derniers mouvements.
- **Mouvements** : dépenses et rentrées ponctuelles, comparées à la provision du mois.
- **Budget** : revenus, charges fixes, pockets du mois et jour de paie.
- **Épargne** : relevés, virements mensuels et courbe projetée.
- **Envies** : wishlist, simulation en direct et bons d'achat.

Le bouton « + Ajouter » note une dépense ou une rentrée depuis n'importe quel écran. La calculette libre (`/calculette`) est en pied de page.

Avec un jour de paie réglé (par exemple le 25), le mois de budget va du 25 au 24 : la paie de fin novembre et ce qui suit comptent pour décembre.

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
- `src/lib/budget/` : calcul pur et testé (surcharges, étalement, bons, pockets, épargne, jour de paie, reste à vivre).
- `src/lib/store/` : chargement des données et mises à jour optimistes côté navigateur.
- `src/components/screens/` : un fichier par écran ; `src/components/` : les briques partagées.
- `src/app/globals.css` : les couleurs, polices et composants de base du design.
- `src/proxy.ts` : rafraîchit la session et protège les pages.

Les ports Supabase sont décalés en 5532x parce que le 54321 est déjà pris sur cette machine.

## Passer sur un Supabase hébergé

1. Crée un projet sur supabase.com.
2. `npx supabase link --project-ref <ref>` puis `npx supabase db push`.
3. Remplace l'URL et la clé dans `.env.local` (Project Settings → API).
