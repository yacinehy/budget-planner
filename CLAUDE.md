# Planificateur de budget mensuel

## But
Outil perso (un seul utilisateur pour l'instant) pour savoir ce qu'il me reste après revenus, charges, imprévus et envies de ma wishlist. Plus de calculatrice, plus d'oubli.

## Stack
Next.js (App Router), TypeScript, Tailwind CSS, Supabase (auth + Postgres). Pas de Stripe pour la V1.

## Principe central
Tout est une ligne avec une **valeur par défaut** que je peux **surcharger sur un mois précis**. Je peux ajouter ou supprimer des lignes librement. Un nouveau montant peut s'appliquer à partir d'un mois donné et pour la suite.

## Modèle de données
Chaque table a un `user_id` (RLS Supabase activée) pour pouvoir ouvrir l'appli à d'autres plus tard.
- `recurring_items`: type (`income` | `expense` | `pocket` | `saving`), libellé, montant par défaut, mois de début, mois de fin optionnel. Ex. salaire, CAF, prime d'activité, loyer, abonnements, virement Livret A. Un pocket ne vaut que pour un mois (début = fin).
- `month_overrides`: `item_id`, mois, montant modifié ou ligne ignorée ce mois-là.
- `vouchers`: enseigne, montant, date d'expiration. Ex. bons d'achat.
- `wishlist_items`: nom, prix, enseigne, mois visé optionnel, statut (envie / planifiée / achetée).
- `unexpected_expenses`: date, libellé, montant, catégorie. Dépenses du quotidien, saisies à la volée.
- `one_off_incomes`: date, libellé, montant. Rentrées ponctuelles (remboursement, vente…).
- `savings_balances`: date, montant total de côté. Relevés d'épargne.
- Réglage: `contingency_monthly`, une provision mensuelle pour les dépenses.

## Écrans
Cinq onglets, pas plus. Une nouvelle fonction se range dans un onglet existant plutôt que d'en créer un.
1. **Accueil**: le reste à vivre en grand, les chiffres clés (entrées, sorties, épargne) avec l'évolution depuis le mois dernier, la répartition « Où part ton argent », les 6 prochains mois, les derniers mouvements, les bons à utiliser, les envies du mois.
2. **Mouvements**: dépenses et rentrées ponctuelles dans une seule liste groupée par jour, ajout rapide (2 champs suffisent), comparaison des dépenses avec la provision.
3. **Budget**: revenus, charges fixes et pockets du mois sur une page, chaque ligne éditable (valeur par défaut + modification pour un mois précis ou à partir d'un mois).
4. **Épargne**: relevés de ce que j'ai de côté, virements mensuels, courbe projetée sur 6 mois, 1 an ou 2 ans.
5. **Envies**: wishlist et simulation au même endroit. Je coche des envies et je vois le reste à vivre en direct, avec un signal clair en cas de dépassement, et je peux les étaler sur plusieurs mois. Les bons d'achat sont sur cette page, déduits automatiquement du prix d'une envie de la même enseigne, avec une alerte avant expiration.

Le bouton « + Ajouter » (dépense ou rentrée) est accessible depuis tous les écrans. La calculette libre est en pied de page.

## Calcul
Reste à vivre = revenus du mois + rentrées ponctuelles − charges du mois − virements d'épargne − pockets − dépenses du mois (ou provision si plus élevée) − envies prévues + bons applicables.

## Design (priorité absolue)
Direction actuelle (choisie le 29/11/2026, à partir d'une capture d'appli fintech) : claire, aérée, simple à comprendre au premier coup d'œil.
- Fond bleu-gris pâle, cartes blanches arrondies avec une ombre douce, un seul accent bleu franc. Vert pour l'argent qui rentre, rouge pour le découvert, ambre pour ce qui expire bientôt. Les couleurs sont des tokens dans `src/app/globals.css`.
- Deux polices : Bricolage Grotesque (chiffres, titres) et Instrument Sans (texte).
- Le reste à vivre est le héros : la seule carte pleine couleur, qui passe au rouge en cas de découvert.
- Onglets en pastilles en haut sur ordinateur, barre d'onglets en bas sur mobile.
- Formulaires repliés derrière un bouton « + Ajouter… » tant qu'on n'en a pas besoin.
- Interdits : icônes emoji, logos et ornements décoratifs, dégradés violet/bleu, look shadcn par défaut, Inter partout, trop d'onglets.
- Tout changement de direction visuelle se propose avant de coder, puis on s'y tient.
- Responsive, mobile d'abord, accessible (contrastes, focus visibles). Les graphiques ont une légende chiffrée et une version lisible sans la couleur.

## Méthode de travail
Procéder par étapes, tester entre chaque:
1. Schéma Supabase + auth + RLS
2. Revenus et charges avec surcharges mensuelles
3. Bons d'achat + wishlist
4. Imprévus
5. Simulation
6. Passe de finition design

Code propre, typé, petites fonctions, calcul du budget isolé dans un module testé.
