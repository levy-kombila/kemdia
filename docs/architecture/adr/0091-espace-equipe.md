# ADR-0091 - Espace de l'équipe

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Tâche** : S9-T03, deuxième partie (espace de l'équipe)

## Contexte

Le menu de l'équipe avait vingt liens à la suite ; sur téléphone, il fallait les faire défiler. L'accueil montrait une carte par
file, même vide, et aucune vente. Les listes ne se lisaient pas d'un coup d'œil.

## Décision

1. **Menu par thème** : Catalogue, Vendeurs, Clients, Finance, Administration. Mêmes liens et mêmes rôles qu'avant. Sur téléphone,
   un menu à ouvrir (`details`, qui marche sans JavaScript).
2. **« À faire »** : seulement les files qui attendent quelqu'un. Les fortes remises n'en sont pas une : lien à part.
3. **Ventes de tout Kemdia** (`GET /admin/sales`) : finance et administrateurs, double authentification. Totaux par jour seulement.
4. **Une vente de Kemdia** = commande confirmée et non annulée, livraison comprise. Une commande Mobile Money pas encore payée n'en
   est pas une.
5. **Tableaux** pour les boutiques et la modération, comme chez le vendeur (ADR-0090).

## Conséquences

- Contrat 2.18.0 ; aucune migration, aucune variable. L'API se déploie avant le site, comme d'habitude.
- La somme des ventes des vendeurs diffère de ce total : eux comptent leurs articles, sans la livraison, après acceptation.
- La requête lit toutes les commandes : un index sur leur date sera utile à partir de quelques dizaines de milliers.

## Alternatives écartées

- **Montrer les ventes à toute l'équipe** : l'argent reste réservé à la finance (ADR-0051).
- **Classement des boutiques** : sans intérêt tant qu'il y a moins de cinq vendeurs.
