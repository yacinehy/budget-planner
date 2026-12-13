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

## En ligne

- **Site** : https://reste-a-vivre-two.vercel.app (Vercel, projet `reste-a-vivre`).
- **Base de données et comptes** : Supabase, projet `reste-a-vivre` (région Paris).
- Les identifiants du site sont ceux de ton compte dans l'appli. Le compte de démo n'existe qu'en local.

### Mettre à jour le site

Un `git push` sur `main` redéploie le site tout seul (le dépôt GitHub est relié à Vercel). À la main :

```bash
vercel deploy --prod
```

Le dernier commit doit être signé par `yacinehy` (`git config user.email` → `113189481+yacinehy@users.noreply.github.com`), sinon Vercel refuse le déploiement.

### Changer la base en ligne

Après avoir ajouté une migration dans `supabase/migrations/` :

```bash
npx supabase db push --remote     # demande le mot de passe de la base (SUPABASE_DB_PASSWORD dans .env.local)
```

Fais-le **avant** de pousser le code qui en dépend.

### Variables du site

Dans Vercel (Settings → Environment Variables) : `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Ce sont des valeurs publiques par conception ; la sécurité vient de la RLS (chaque ligne n'est lisible que par son propriétaire).

### Sauvegarde

Chaque soir à 21 h, le Mac sauvegarde la base en ligne dans `backups/en-ligne/AAAA-MM-JJ.tar.gz` (une archive de CSV par table, comptes compris ; les 30 dernières sont gardées). Si le Mac dort à 21 h, la sauvegarde part au réveil. Journal : `backups/en-ligne/backup.log`.

```bash
./scripts/backup-prod.sh                                         # sauvegarde à la main
launchctl print gui/$(id -u)/com.reste-a-vivre.backup | grep state  # tâche programmée
```

La tâche est décrite dans `~/Library/LaunchAgents/com.reste-a-vivre.backup.plist`. Le script lit `SUPABASE_DB_PASSWORD` et `SUPABASE_POOLER_URL` dans `.env.local`.

Restaurer une table depuis une archive (exemple) :

```bash
tar -xzf backups/en-ligne/2026-11-29.tar.gz -C /tmp/restauration
psql "$SUPABASE_POOLER_URL" -c "\copy public.recurring_items from '/tmp/restauration/public.recurring_items.csv' with csv header"
```

Le dossier `backups/` n'est jamais commité ni envoyé à Vercel (`.gitignore`, `.vercelignore`). Il contient des données personnelles.

### Comptes et sécurité

Le site est ouvert : chacun peut créer un compte.

- **Mot de passe** : 10 caractères minimum, avec majuscule, minuscule et chiffre (règle appliquée par Supabase et rappelée dans le formulaire, `src/lib/auth/password.ts`).
- **E-mail confirmé** : un compte ne s'active qu'après le lien reçu par e-mail. Les liens (confirmation, mot de passe oublié) reviennent sur `/auth/callback`, qui n'accepte de rediriger que vers une page du site.
- **Données privées** : chaque table a la RLS activée ; une ligne n'est lisible et modifiable que par son propriétaire.
- **Suppression** : « Supprimer mon compte » (pied de page) efface le compte et toutes ses données (`delete_my_account`, cascade).
- **E-mails** : envoyés par le service intégré de Supabase, limité à quelques e-mails par heure. Au-delà de quelques inscriptions, branche un SMTP (Supabase › Authentication › Emails › SMTP Settings), par exemple Resend.

Les réglages Auth en ligne (inscriptions, règle de mot de passe, adresses de retour) se changent dans le tableau de bord Supabase ou avec `supabase config push --remote`.

### Sur le téléphone

Ouvre le site dans Safari, puis Partager › Sur l'écran d'accueil : il s'ouvre ensuite en plein écran, avec son icône.

### Repartir de zéro sur un autre Supabase

1. Crée un projet sur supabase.com.
2. `npx supabase link --project-ref <ref>` puis `npx supabase db push --remote`.
3. Mets l'URL et la clé publique du projet dans les variables Vercel et dans `.env.production.local`.
