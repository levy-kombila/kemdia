# ADR-0090 - Tableau de bord du vendeur

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Tâche** : S9-T03, première partie (espace vendeur)

## Contexte

L'accueil du vendeur comptait ses produits en lisant une page de 100 produits, sans montrer ses ventes ni son stock. Les listes de
commandes et de produits ne se lisaient pas d'un coup d'œil.

## Décision

1. **Un seul appel** `GET /vendors/dashboard` : commandes à traiter, ventes, produits, abonnés. La boutique vient du compte, jamais
   de la requête. Aucune donnée de client.
2. **« À faire » d'abord** : commandes à accepter, produits à réapprovisionner ou refusés, vérification.
3. **Une vente** = commande acceptée par la boutique et non annulée, au montant de ses articles, avant commission.
4. **30 jours comparés aux 30 jours d'avant**, par jour de Libreville.
5. **À réapprovisionner** : produit en ligne dont une variante en vente a 3 articles ou moins.
6. **Graphique dessiné en SVG**, sans bibliothèque, doublé d'un tableau pour les lecteurs d'écran.
7. Commandes et produits en **vrais tableaux** ; sur téléphone, l'état et la ville passent sous le nom.

## Conséquences

- Contrat 2.17.0 ; aucune migration, aucune variable. L'API se déploie avant le site, comme d'habitude.
- Calcul à chaque ouverture de la page, sans tâche de fond : rien ne réveille la base quand personne ne regarde (ADR-0068).
- L'en-tête du site reste affiché dans l'espace vendeur.

## Alternatives écartées

- **Bibliothèque de graphiques** : plusieurs dizaines de Ko pour des barres.
- **Table de statistiques mise à jour en continu** : inutile à ce volume, et une source d'erreurs de plus.
- **Montants versés** : les commissions sont en attente du client.
