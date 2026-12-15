# Déploiement et exploitation

Le site tourne sur **Vercel** (application) et **Supabase** (base Postgres + comptes). Ce document décrit comment mettre à jour l'un et l'autre, et comment s'en sortir si quelque chose casse.

← [Retour au README](../README.md)

## Mettre à jour le site

Un `git push` sur `main` redéploie le site tout seul (le dépôt est relié à Vercel). À la main :

```bash
vercel deploy --prod
```

Avec l'offre gratuite de Vercel, le **dernier commit doit être signé par le propriétaire du compte Vercel** (vérifie `git config user.email`), sinon le déploiement est refusé.

Les captures et les fichiers privés ne partent pas chez Vercel : `.vercelignore` exclut `backups/`, `.env*`, `supabase/.temp/`, etc. (la CLI Vercel n'applique pas `.gitignore`).

## Variables d'environnement

Dans Vercel (*Settings → Environment Variables*) :

| Variable | Valeur |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | la clé « publishable » du projet |

Ces valeurs sont publiques par conception : la sécurité vient de la RLS (chaque ligne n'est lisible que par son propriétaire), pas du secret de la clé. Le mot de passe de la base, lui, ne va **jamais** dans Vercel ni dans Git : il reste dans `.env.local` (voir `.env.example`).

## Changer la base en ligne

Après avoir ajouté une migration dans `supabase/migrations/` :

```bash
npx supabase db push --remote     # demande le mot de passe de la base (SUPABASE_DB_PASSWORD)
```

Fais-le **avant** de pousser le code qui en dépend, sinon le site en ligne cherchera des colonnes qui n'existent pas encore.

## Comptes et sécurité

Les inscriptions sont ouvertes : chacun peut créer un compte.

- **Mot de passe** : 10 caractères minimum, avec majuscule, minuscule et chiffre. La règle est appliquée par Supabase et rappelée dans le formulaire (`src/lib/auth/password.ts`).
- **E-mail confirmé** : un compte ne s'active qu'après le lien reçu par e-mail. Les liens (confirmation, mot de passe oublié) reviennent sur `/auth/callback`, qui n'accepte de rediriger que vers une page du site (pas de redirection ouverte, testé).
- **Données privées** : la RLS est activée sur les 10 tables ; une ligne n'est lisible et modifiable que par son propriétaire (`(select auth.uid()) = user_id`).
- **Suppression** : « Supprimer mon compte » (Réglages) efface le compte et toutes ses données (`delete_my_account`, en cascade).
- **E-mails** : envoyés par le service intégré de Supabase, limité à quelques e-mails par heure. Au-delà de quelques inscriptions, branche un SMTP (*Supabase › Authentication › Emails › SMTP Settings*), par exemple Resend.

Les réglages Auth du projet en ligne (inscriptions, règle de mot de passe, adresses de retour) se changent dans le tableau de bord Supabase ou avec `supabase config push --remote` à partir d'un fichier de configuration minimal (seules les clés déclarées sont modifiées ; lance d'abord `supabase config diff`).

### Fermer ou rouvrir les inscriptions

Dans la configuration Auth du projet Supabase : `enable_signup` à `false` pour fermer, à `true` pour rouvrir. Fermées, la création d'un compte est refusée par Supabase (message « Les inscriptions sont fermées ») ; les comptes existants se connectent toujours.

## Sauvegarde

`scripts/backup-prod.sh` exporte chaque table de la base en ligne en CSV (comptes compris) dans `backups/en-ligne/AAAA-MM-JJ.tar.gz` et garde les 30 plus récentes. Il lit `SUPABASE_DB_PASSWORD` et `SUPABASE_POOLER_URL` dans `.env.local`.

```bash
./scripts/backup-prod.sh      # à la main
```

Sur macOS, une tâche `launchd` (`~/Library/LaunchAgents/com.reste-a-vivre.backup.plist`) le lance chaque soir à 21 h ; si le Mac dort à cette heure, la sauvegarde part au réveil. Journal : `backups/en-ligne/backup.log`.

Restaurer une table depuis une archive :

```bash
mkdir /tmp/restauration && tar -xzf backups/en-ligne/2026-11-29.tar.gz -C /tmp/restauration
psql "$SUPABASE_POOLER_URL" -c "\copy public.recurring_items from '/tmp/restauration/public.recurring_items.csv' with csv header"
```

Le dossier `backups/` contient des données personnelles : il n'est jamais commité ni envoyé à Vercel.

## Repartir de zéro sur un autre Supabase

1. Crée un projet sur [supabase.com](https://supabase.com).
2. `npx supabase link --project-ref <ref>` puis `npx supabase db push --remote`.
3. Mets l'URL et la clé publique du projet dans les variables Vercel (et dans `.env.production.local` en local).
4. Règle l'authentification (inscriptions, règle de mot de passe, adresse du site) comme ci-dessus.

## Environnement local

Prérequis : Node 20+, Docker Desktop démarré.

```bash
npm install
npx supabase start          # Postgres + Auth en local (ports 5532x, voir supabase/config.jsonc)
cp .env.example .env.local  # puis colle l'URL et la clé de `npx supabase status`
npm run dev                 # http://localhost:3000
npm run seed:demo           # compte de démo : demo@budget.test
```

Si le port 54321 est déjà pris sur ta machine, les ports sont décalés dans `supabase/config.jsonc`.
