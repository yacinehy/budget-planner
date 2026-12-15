<div align="center">

# Reste à vivre.

**Combien puis-je encore dépenser ?**<br>
Un planificateur de budget mensuel qui répond à cette seule question, sans te demander de tout noter.

[![CI](https://github.com/yacinehy/budget-planner/actions/workflows/ci.yml/badge.svg)](https://github.com/yacinehy/budget-planner/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-4-38bdf8?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ecf8e?logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/d%C3%A9ploy%C3%A9%20sur-Vercel-000?logo=vercel)

**[Essayer l'appli →](https://reste-a-vivre-two.vercel.app)** &nbsp;·&nbsp; [Fonctionnalités](#fonctionnalités) &nbsp;·&nbsp; [Sous le capot](#sous-le-capot) &nbsp;·&nbsp; [Lancer en local](#lancer-en-local)

<br>

<img src="docs/screenshots/accueil.png" alt="Accueil : « Tu peux encore dépenser 507,25 € jusqu'au 24 décembre, soit 50,72 € par jour »" width="900">

</div>

> **In English** — *Reste à vivre* ("what's left to live on") is a personal-budget web app built with Next.js 16, React 19, TypeScript, Tailwind 4 and Supabase (Postgres, Auth, row-level security), deployed on Vercel. Its home screen answers a single question — *how much can I still spend until my next payday?* — and it stays useful even if you don't log every expense: just tell it what you have left and it plans the following months from there. The UI is in French; try it with a free account at the link above.

## L'idée

La plupart des applications de budget demandent de noter chaque café, et on abandonne au bout de deux semaines. Ici, l'accueil répond à **une seule question** — *combien je peux encore dépenser jusqu'à ma prochaine paie ?* — et tout le reste est là pour que ce chiffre soit juste, **même si tu ne notes pas tout** : tu peux à tout moment dire « il me reste 420 € » et l'appli repart de là, en prévoyant les mois suivants.

<table>
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/installation-2-aujourdhui.png" alt="Installation guidée, dernière étape"><br><sub><b>Une installation guidée</b>, une question par écran : l'appli calcule elle-même ton point de départ.</sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/envies-prevoir.png" alt="Prévoir l'achat d'une envie"><br><sub><b>Prévoir un achat</b> : on voit ce qu'il restera avant de valider. Les bons d'achat sont déduits tout seuls.</sub></td>
  </tr>
</table>

## Fonctionnalités

**Au quotidien**
- **Une réponse claire** : « Tu peux encore dépenser X € jusqu'au 24 décembre, soit Y € par jour », qui baisse à chaque dépense notée.
- **Noter en deux champs**, depuis n'importe quel écran (« + Ajouter »), dépenses comme argent reçu en plus.
- **Mettre à jour son montant** sans tout noter : on dit combien il reste, ou on part de son solde bancaire moins ce qui n'est pas encore parti.
- **Importer un relevé bancaire** (CSV : Revolut, banques françaises) : aperçu, doublons et dépenses fixes déjà prévues décochés, ajout groupé.

**Pour voir plus loin**
- **Budget** : revenus et dépenses fixes avec une valeur par défaut, modifiable *pour un mois* ou *à partir d'un mois*. Enveloppes d'un mois (un week-end, des cadeaux).
- **Mois de paie** : avec une paie le 25, le mois va d'une paie à l'autre.
- **Épargne** : ce qu'on a de côté, ce qu'on met de côté chaque mois, et une courbe projetée sur 6 mois, 1 an ou 2 ans.
- **Envies et bons d'achat** : on prévoit un achat (quand, en combien de fois) avec son effet sur le mois ; les bons de la même enseigne sont déduits du prix, avec une alerte avant expiration.
- **Calculette libre**, hors budget.

**Comptes**
- Inscription ouverte avec **mot de passe solide** et **confirmation par e-mail**, mot de passe oublié, **suppression du compte** et de toutes ses données.
- Installable sur téléphone (**PWA**) : icône et ouverture en plein écran.

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/screenshots/mobile-accueil.png" alt="Accueil sur téléphone"></td>
    <td width="33%" align="center"><img src="docs/screenshots/mobile-montant.png" alt="Mettre à jour son montant, sur téléphone"></td>
    <td width="34%" align="center"><img src="docs/screenshots/installation-1-paie.png" alt="Première question de l'installation guidée"></td>
  </tr>
  <tr>
    <td colspan="3" align="center"><sub>Pensé mobile d'abord : barre d'onglets en bas, fenêtres qui montent du bas de l'écran.</sub></td>
  </tr>
</table>

<details>
<summary><b>Voir les autres écrans</b></summary>
<br>

| Dépenses | Budget |
| --- | --- |
| <img src="docs/screenshots/depenses.png" alt="Dépenses"> | <img src="docs/screenshots/budget.png" alt="Budget"> |

| Épargne | Envies |
| --- | --- |
| <img src="docs/screenshots/epargne.png" alt="Épargne"> | <img src="docs/screenshots/envies.png" alt="Envies"> |

</details>

## Sous le capot

| | |
| --- | --- |
| **Front** | Next.js 16 (App Router, Turbopack), React 19, TypeScript strict, Tailwind CSS 4 |
| **Back** | Supabase : Postgres, Auth, **row-level security** sur chaque table |
| **Tests** | Vitest sur le calcul, l'import de relevés et les règles d'authentification |
| **Déploiement** | Vercel (déploiement à chaque `push`), CI GitHub Actions |

Quelques choix dont je suis content :

- **Le calcul est un module pur** (`src/lib/budget`), sans React ni DOM : montants en **centimes entiers**, aucune dépendance, couvert par les tests. L'écran n'affiche que ce qu'il renvoie. → [détail du calcul](docs/ARCHITECTURE.md#le-calcul-srclibbudget)
- **La base ne fait confiance à personne** : le navigateur parle à Supabase avec la clé publique, et c'est la RLS de Postgres qui garantit que chacun ne voit que ses lignes. La suppression d'un compte efface tout en cascade.
- **Un import CSV écrit à la main**, sans bibliothèque : séparateur deviné, décimales françaises ou anglaises, Windows-1252, colonnes débit/crédit, frais, opérations annulées, détection des doublons.
- **Écritures optimistes** : l'écran bouge tout de suite et revient en arrière si la base refuse.
- **Sécurité des comptes** : règle de mot de passe appliquée côté serveur *et* annoncée dans le formulaire, route de retour des e-mails qui ne redirige que vers une page du site.
- **Accessibilité** : focus visibles, `<dialog>` natif, `aria-live` sur les montants, `prefers-reduced-motion`, graphiques lisibles sans la couleur.
- **Des captures d'écran reproductibles** : `npm run screenshots` pilote Chrome en headless (sans dépendance) pour régénérer toutes les images de ce README.

→ [Architecture complète](docs/ARCHITECTURE.md) · [Déploiement et exploitation](docs/DEPLOIEMENT.md)

## Lancer en local

Prérequis : Node 20+ et Docker Desktop démarré.

```bash
git clone https://github.com/yacinehy/budget-planner.git && cd budget-planner
npm install
npx supabase start            # Postgres + Auth en local
cp .env.example .env.local    # colle l'URL et la clé affichées par `npx supabase status`
npm run dev                   # http://localhost:3000
npm run seed:demo             # (facultatif) un compte de démo rempli : demo@budget.test
```

```bash
npm test             # tests
npm run lint
npm run typecheck
npm run build
```

## Structure

```
src/
  app/                 routes Next.js (écrans, /auth/callback, manifeste PWA, icônes)
  components/          briques partagées ; screens/ = un fichier par écran
  lib/
    budget/            ← le calcul pur et testé
    import/            lecture et tri des relevés bancaires
    auth/              règles de mot de passe, redirections sûres
    store/             chargement des données, écritures optimistes
supabase/migrations/   schéma, RLS, fonctions
scripts/               données de démo, captures d'écran, sauvegarde
docs/                  architecture, déploiement, captures
```

`CLAUDE.md` décrit le cahier des charges et les règles de design qui ont guidé le projet, construit avec l'aide de [Claude Code](https://claude.com/claude-code).

## Pistes

- Mentions légales et politique de confidentialité, export de ses données.
- Envoi d'e-mails par un SMTP dédié (le service intégré de Supabase est limité).
- Catégories de dépenses et graphique par catégorie.
- Connexion bancaire automatique (open banking) à la place de l'import CSV.
- Mode sombre.

---

<div align="center">
<sub>Fait par <a href="https://github.com/yacinehy">@yacinehy</a></sub>
</div>
