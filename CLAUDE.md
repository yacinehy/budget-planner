# Planificateur de budget mensuel

## But
Outil perso (un seul utilisateur pour l'instant) pour savoir ce qu'il me reste après revenus, charges, imprévus et envies de ma wishlist. Plus de calculatrice, plus d'oubli.

## Stack
Next.js (App Router), TypeScript, Tailwind CSS, Supabase (auth + Postgres). Pas de Stripe pour la V1.

## Principe central
Tout est une ligne avec une **valeur par défaut** que je peux **surcharger sur un mois précis**. Je peux ajouter ou supprimer des lignes librement. Un nouveau montant peut s'appliquer à partir d'un mois donné et pour la suite.

## Modèle de données
Chaque table a un `user_id` (RLS Supabase activée) pour pouvoir ouvrir l'appli à d'autres plus tard.
- `recurring_items`: type (`income` | `expense`), libellé, montant par défaut, mois de début, mois de fin optionnel. Ex. salaire, CAF, prime d'activité, loyer, abonnements.
- `month_overrides`: `item_id`, mois, montant modifié ou ligne ignorée ce mois-là.
- `vouchers`: enseigne, montant, date d'expiration. Ex. bons d'achat.
- `wishlist_items`: nom, prix, enseigne, mois visé optionnel, statut (envie / planifiée / achetée).
- `unexpected_expenses`: date, libellé, montant, catégorie. Dépenses imprévues, saisies à la volée.
- Réglage: `contingency_monthly`, une provision mensuelle pour imprévus.

## Écrans
1. **Revenus et charges**: liste éditable, valeur par défaut + modification pour un mois précis.
2. **Bons d'achat**: enseigne, montant, expiration, alerte avant expiration.
3. **Wishlist**: envies avec prix. Si un bon existe pour l'enseigne, il est déduit automatiquement du prix.
4. **Imprévus**: ajout rapide (2 champs suffisent), historique du mois, comparaison avec la provision.
5. **Simulation**: je coche des envies, et je vois le reste à vivre en direct, avec un signal clair en cas de dépassement. Option pour étaler les envies sur plusieurs mois.

## Calcul
Reste à vivre = revenus du mois − charges du mois − imprévus du mois (ou provision si plus élevée) − prix des envies cochées + bons applicables.

## Design (priorité absolue)
Pas de "AI slop". L'interface doit être soignée, moderne, originale, et ne ressembler à aucune appli générée par IA.
- Interdits: dégradés violet/bleu, cartes arrondies identiques en grille, icônes emoji, look shadcn par défaut, Inter partout, layout dashboard générique, palette timide.
- Attendus: direction artistique assumée et cohérente, typographie avec du caractère (choisir 2 polices distinctives), palette marquée, composition de page non standard, micro-interactions utiles, chiffres mis en valeur (le reste à vivre est le héros de l'écran).
- Proposer une direction visuelle précise avant de coder l'UI, puis s'y tenir.
- Responsive, mobile d'abord, accessible (contrastes, focus visibles).

## Méthode de travail
Procéder par étapes, tester entre chaque:
1. Schéma Supabase + auth + RLS
2. Revenus et charges avec surcharges mensuelles
3. Bons d'achat + wishlist
4. Imprévus
5. Simulation
6. Passe de finition design

Code propre, typé, petites fonctions, calcul du budget isolé dans un module testé.
