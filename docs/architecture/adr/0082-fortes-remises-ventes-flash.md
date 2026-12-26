# ADR-0082 — Fortes remises vérifiées, ventes flash sans produit épuisé

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Tâche** : S9-T19

## Contexte

Le site vérifie seulement que le prix barré est plus haut que le prix : -92 % passe sans alerte. Un vendeur change ses prix
**sans** nouvelle modération, donc un contrôle à la validation ne suffit pas. Les ventes flash montraient aussi des produits
épuisés (« Plus que 0 en stock »).

## Décision

1. **Signaler, ne pas bloquer.** Seuil : 70 % (`STRONG_DISCOUNT_PERCENT`), sur la remise arrondie que voit le client.
2. La liste porte sur ce qui est **en ligne maintenant**, y compris les offres jamais modérées : posées sur une fiche commune,
   ou remises en vente. Boutiques suspendues et variantes hors vente exclues.
3. Filtre `discount=strong` de `GET /moderation/products`. Contrat 2.14.0, aucune migration.
4. Équipe : onglet « Fortes remises », étiquette, avis sur la fiche, compteur caché quand il n'y a rien.
5. Ventes flash de l'accueil : produits en stock seulement. La page Promotions garde les produits épuisés, avec leur mention.

## Conséquences

- L'équipe doit regarder l'onglet : ni e-mail, ni bouton « vérifié ». Une vraie liquidation y reste affichée.
- Sans produit en stock et en promotion, le bandeau « Ventes flash » disparaît de l'accueil.

## Alternatives écartées

- **Refuser au-delà d'un seuil** : bloque une vraie liquidation, et le vendeur se mettrait juste en dessous.
- **Garder l'historique des prix** : plus sûr, mais il faut des mois de données ; à revoir après l'ouverture des ventes.
