# ADR-0085 — Boutique officielle cachée tant qu'elle est vide

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Tâche** : S9-T22 (question du propriétaire : « qui ajoute les produits là-bas ? »)

## Contexte

La boutique officielle Kemdia apparaît en tête de l'annuaire, avec « 0 produit ». Aucun écran ne permet de lui ajouter des
produits, et le client n'a pas encore dit si Kemdia vendra lui-même.

## Décision

1. Sans produit en ligne, elle n'apparaît ni dans l'annuaire ni dans les suggestions de recherche.
2. Elle revient seule, en tête, avec son premier produit : aucun réglage à changer.
3. Son adresse répond toujours : un ancien lien ne casse pas.
4. Les boutiques des vendeurs restent listées même vides : un nouveau vendeur doit pouvoir partager la sienne.

## Conséquences

- Contrat 2.16.1 ; aucune migration, aucune variable.
- Écran pour remplir la boutique officielle : **en attente du client**.

## Alternatives écartées

- **La supprimer** : elle sert de propriétaire aux produits importés, et des règles de la base la protègent.
- **La désactiver à la main** : il faudrait penser à la réactiver.
