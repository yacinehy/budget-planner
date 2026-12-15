# Architecture

← [Retour au README](../README.md)

## Vue d'ensemble

```mermaid
flowchart LR
  subgraph Navigateur
    UI["Écrans React<br/>(src/components)"] --> Store["Store optimiste<br/>(src/lib/store)"]
    Store --> Calc["Calcul pur et testé<br/>(src/lib/budget)"]
    Calc --> UI
  end
  Store <-->|"supabase-js<br/>(clé publique + session)"| API["Supabase<br/>PostgREST + Auth"]
  API --> DB[("Postgres<br/>RLS sur chaque table")]
  Proxy["proxy.ts<br/>(session + redirection)"] -.protège.-> UI
  Callback["/auth/callback<br/>(liens e-mail)"] --> API
```

- **Tout le calcul se fait dans le navigateur**, à partir des lignes chargées une fois au démarrage : changer de mois, prévoir un achat ou simuler un recalage est instantané, sans aller-retour réseau.
- **La base ne fait confiance à personne** : le navigateur parle à Supabase avec la clé publique et la session de l'utilisateur ; c'est la RLS de Postgres qui garantit qu'on ne lit et n'écrit que ses propres lignes.
- **Les écritures sont optimistes** (`src/lib/store/budget-store.tsx`) : l'écran bouge tout de suite, et revient en arrière avec un message si Supabase refuse.

## Le calcul (`src/lib/budget`)

Module sans dépendance au DOM ni à React, entièrement typé et couvert par les tests (`budget.test.ts`). Les montants sont des **entiers en centimes**, jamais des flottants.

```
reste à vivre du mois =
    report du mois précédent
  + revenus + rentrées ponctuelles
  − dépenses fixes − virements d'épargne − enveloppes
  − max(dépenses notées, budget du quotidien)
  − achats prévus + bons d'achat applicables
```

Principes :

- **Tout est une ligne avec une valeur par défaut**, surchargeable pour un mois précis (`month`) ou à partir d'un mois (`onward`). `resolveLine` tranche : surcharge du mois, puis dernière surcharge « à partir de », puis valeur par défaut.
- **Le mois de budget suit la paie** : avec une paie le 25, la paie et les dépenses du 25 au 24 comptent pour le mois suivant (`budgetMonthOf`, `budgetPeriod`).
- **Ce qu'on affiche** (« Tu peux encore dépenser », `leftToSpend`) est le reste à vivre, plus la part du budget du quotidien pas encore dépensée : chaque dépense notée le fait baisser tout de suite.
- **Le report** additionne, mois après mois, ce qui restait vraiment (`carryInto`).
- **Recaler** (`openingForTarget`) : on dit « il me reste X », l'appli en déduit le montant de départ qui fait afficher exactement X (enveloppes, achats prévus et mouvements du jour compris), puis repart de là.
- **Les bons d'achat** sont répartis sur les envies de la même enseigne (`allocateVouchers`), ceux qui expirent le plus tôt d'abord, sans jamais dépasser le prix.

## Données (`supabase/migrations`)

| Table | Contenu |
| --- | --- |
| `recurring_items` | lignes récurrentes : `income`, `expense`, `saving` ; `pocket` (enveloppe d'un seul mois) |
| `month_overrides` | montant modifié (ce mois / à partir de ce mois) ou ligne ignorée |
| `unexpected_expenses` | dépenses du quotidien |
| `one_off_incomes` | argent reçu en plus (remboursement, vente…) |
| `savings_balances` | ce qu'on a de côté, à une date |
| `wishlist_items`, `vouchers` | envies (statut, mois visé, étalement) et bons d'achat |
| `user_settings` | jour de paie, budget du quotidien, report, point de départ |
| `scratch_sheets`, `scratch_entries` | calculette libre, hors budget |

Chaque table a un `user_id` (`default auth.uid()`, `on delete cascade`) et une politique RLS unique `owner_all`. `delete_my_account()` (`security definer`, réservée aux comptes connectés) supprime l'utilisateur et, en cascade, tout ce qui lui appartient.

## Import d'un relevé bancaire (`src/lib/import`)

`statement.ts` lit un export CSV sans bibliothèque : séparateur deviné, guillemets, décimales françaises ou anglaises, colonnes reconnues par leurs en-têtes (Revolut, banques françaises, colonnes débit/crédit séparées), opérations annulées ignorées, frais ajoutés au coût. `review.ts` trie ensuite les lignes pour le mois de budget : doublons et opérations qui ressemblent à une dépense fixe ou à un revenu déjà prévu sont décochés par défaut. Le fichier est lu dans le navigateur ; seules les lignes cochées sont enregistrées.

## Design

Des *tokens* Tailwind v4 dans `src/app/globals.css` (couleurs, rayons, ombres, composants de base), deux polices (Bricolage Grotesque pour les chiffres et les titres, Instrument Sans pour le texte), un seul accent bleu. Accessibilité : focus visibles, `<dialog>` natif pour les fenêtres, `aria-live` sur les montants, respect de `prefers-reduced-motion`, graphiques lisibles sans la couleur.

## Captures d'écran

`npm run screenshots` régénère `docs/screenshots/` : un script pilote le Chrome installé en mode headless via le protocole DevTools (sans dépendance), se connecte au compte de démo local, parcourt l'appli et crée un compte jetable pour photographier l'installation guidée, qu'il supprime ensuite.
