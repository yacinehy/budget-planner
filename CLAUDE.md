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
Cinq onglets, pas plus. Une nouvelle fonction se range dans un onglet existant (ou dans Réglages) plutôt que d'en créer un.
0. **Installation guidée** (nouveau compte) : une question par écran — quand tombe la paie, ce que je gagne, mes dépenses fixes, où j'en suis aujourd'hui. L'appli calcule le point de départ (compte − dépenses fixes pas encore passées).
1. **Accueil** : une seule réponse en grand, « Tu peux encore dépenser X € jusqu'au …, soit Y € par jour », avec « Noter une dépense » et le lien « Ce n'est pas le bon montant ? Mets-le à jour ». Puis les dernières dépenses, « D'où vient ce chiffre » en phrases simples, les prochains mois, et des alertes seulement s'il y en a.
2. **Dépenses** : ajout rapide (2 champs), liste du mois par jour, argent en plus, budget du quotidien, import depuis la banque (CSV).
3. **Budget** : ce que je gagne, mes dépenses fixes, mes enveloppes du mois ; chaque ligne éditable (ce mois-ci, à partir de ce mois, tous les mois).
4. **Épargne** : ce que j'ai de côté, ce que je mets de côté chaque mois, courbe sur 6 mois, 1 an ou 2 ans.
5. **Envies** : ma liste ; « Prévoir l'achat » (quand, en combien de fois) montre ce qu'il restera avant de valider. Bons d'achat déduits automatiquement, alerte avant expiration.

**Mettre à jour mon montant** (accueil, Dépenses, Réglages) : pour qui ne note pas tout, on dit juste combien il reste (ou on part du solde bancaire moins ce qui n'est pas encore parti) ; l'appli repart de ce montant à aujourd'hui (`openingForTarget`) et prévoit les mois suivants.

**Réglages** (pied de page) : paie, budget du quotidien, report d'un mois sur l'autre, mon montant, compte (déconnexion, suppression). Le bouton « + Ajouter » est accessible depuis tous les écrans.

**Vocabulaire** : des mots simples, jamais de jargon. Dire « dépenses fixes », « enveloppes », « budget du quotidien », « argent en plus », « ce qu'il te restait », « point de départ » ; pas « charges », « pockets », « provision », « rentrées », « report », « situation de départ ».

## Calcul
Reste à vivre = revenus du mois + rentrées ponctuelles − charges du mois − virements d'épargne − pockets − dépenses du mois (ou provision si plus élevée) − envies prévues + bons applicables.
Ce qu'on affiche (« Tu peux encore dépenser », `leftToSpend`) ajoute la part de la provision pas encore dépensée : chaque dépense notée le fait baisser tout de suite.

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
