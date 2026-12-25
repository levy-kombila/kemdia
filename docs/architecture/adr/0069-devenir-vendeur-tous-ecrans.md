# ADR-0069 — « Devenir vendeur » visible sur tous les écrans

- **Statut** : Accepté
- **Date** : 2026-12-25
- **Tâche** : S9-T06 (remarque du client)

## Contexte

L'encart vert « Vendez sur Kemdia » ne s'affiche qu'à partir de 1280 px de large. Sur téléphone, tablette et petit
ordinateur, il ne restait qu'un lien en bas de page (et, en vitrine, une diapositive qui défile). Or Kemdia recrute ses premiers vendeurs, surtout sur téléphone.

## Décision

1. Accueil : un bandeau vert sous la bannière, en dessous de 1280 px seulement (l'encart le remplace au-dessus).
2. Menu du compte et page « Mon compte » : « Devenir vendeur » pour un client sans boutique active, absent pour un vendeur ou l'équipe. Visiteur non connecté : un lien sur la page « Mon compte ».
3. Tous mènent à `/vendre`, qui explique avant de demander un compte. Pour un vendeur, le bandeau devient « Votre boutique Kemdia » et mène à `/vendeur`. L'équipe voit le bandeau de l'accueil, comme l'encart d'avant.

Choix du 2026-12-25 : options recommandées retenues sans être reposées (ta demande du 2026-10-23).

## Conséquences

- Aucun changement de l'API ni de la base. Le contenu sous la bannière descend d'environ 90 px sur téléphone.

## Alternatives écartées

- **Un 6e onglet en bas de l'écran** : trop serré sur un petit téléphone.
- **Afficher l'encart complet sur téléphone** : il prendrait presque un écran entier.
