# ADR-0083 — Fermer définitivement une boutique

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Tâche** : S9-T20 (demande du propriétaire : retirer ses deux boutiques de test quand cinq vendeurs seront confirmés)

## Contexte

L'équipe pouvait seulement suspendre une boutique. Ses données restaient en base, et le compte du vendeur ne pouvait pas être
supprimé. Une commande et sa facture se gardent dix ans, et une fiche peut être vendue par plusieurs boutiques.

## Décision

1. **Deux temps** : suspendre (ou refuser) d'abord, supprimer ensuite, en retapant le nom exact.
2. **Administrateur seulement**, double authentification récente, 5 suppressions par minute, jamais sa propre boutique ni
   celle de Kemdia. L'équipe Catalogue peut seulement suspendre.
3. **Une boutique qui figure dans une commande, même annulée, ne se supprime pas** : elle reste suspendue. (Remplacé par
   l'[ADR-0096](0096-depart-vendeur-avec-commandes.md).)
4. Tout ou rien, dans une transaction : boutique, dossier de vérification, images, avis, abonnés, offres, photos, fiches.
   Une ligne reste au journal d'audit.
5. **Fiche vendue aussi par une autre boutique** : gardée en ligne avec ses photos. Une photo ne peut pas changer de produit :
   l'offre qui les porte devient un « garde-photos » archivé, sans stock ni boutique (`shop_id = id`).
6. Verrous : fiches puis produits, comme partout. Un interblocage devient « réessayez » au lieu d'une erreur 500.

## Conséquences

- Contrat 2.15.0, aucune migration, aucune variable. Le vendeur peut ensuite supprimer son compte ou refaire une demande.
- Aucun e-mail à la suppression : le vendeur est prévenu par celui de la suspension.
- Une publicité de l'accueil qui mène à la boutique doit être retirée à la main : l'écran le rappelle.
- Un vendeur qui a eu des commandes et veut partir : à traiter avant l'ouverture des ventes.

## Alternatives écartées

- **Supprimer en un clic** : trop facile à déclencher par erreur, et irréversible.
- **Donner le garde-photos à Kemdia** : bloquait des fusions de fiches (relecture de sécurité).
- **Supprimer à la main dans la base** : risqué, sans trace.
