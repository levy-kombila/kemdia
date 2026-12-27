# Rapport - S9-T31 : départ d'un vendeur qui a eu des commandes

|                                                 |                                  |
| ----------------------------------------------- | -------------------------------- |
| **Date**                                        | 2026-12-27                       |
| **Sprint / tâches**                             | S9 - S9-T31                      |
| **Version**                                     | v0.9.x ; contrat de l'API 2.19.0 |
| **Sections du cahier d'architecture modifiées** | §3.69 - version 4.67             |

## 1. Résumé

Un vendeur qui a déjà vendu peut maintenant quitter Kemdia. Avant, sa boutique restait suspendue pour toujours et il ne pouvait pas
supprimer son compte.

## 2. Fonctionnalités livrées

Étapes d'un départ :

1. Le vendeur archive ses produits et finit ses commandes.
2. L'équipe suspend la boutique.
3. 30 jours après la dernière livraison, et une fois le vendeur payé, un administrateur la supprime.

- L'écran montre à l'administrateur le nombre de commandes, le montant des articles livrés et la date de la dernière livraison.
- Commandes et factures restent. Une petite trace garde le nom, la ville et le total des ventes.
- L'écran de suspension prévient que le vendeur ne pourra plus répondre à ses commandes.
- Centre d'aide : « Comment fermer ma boutique ? ». Politique de confidentialité complétée.

## 3. Décisions techniques

[ADR-0096](../architecture/adr/0096-depart-vendeur-avec-commandes.md). Une migration (table `vendors.closed_shops`), aucune variable.

## 4. Sécurité

Relecture indépendante (agent séparé, avant la PR) : aucun problème bloquant.

| Problème relevé                                                                  | Correction                                                           |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Moyen : l'administrateur confirmait le paiement sans voir le montant             | Chiffres affichés avant la suppression, réservés aux administrateurs |
| Faible : blocage possible entre la fermeture et l'effacement d'un compte client  | Même ordre de verrous partout                                        |
| Faible : erreur 500 si un avis est envoyé pendant la fermeture                   | « Produit introuvable »                                              |
| Faible : délai de 30 jours ignoré si la date de livraison manque                 | Refus dans ce cas                                                    |
| Faible : documents en retard                                                     | ADR-0083 et journal d'audit complétés                                |
| Faible : rien n'efface la trace après dix ans, comme pour les commandes          | Noté en limite                                                       |
| Faible : fermeture simultanée avec un avis ou un effacement de compte non testée | Noté en limite                                                       |

## 5. Qualité

- Tests unitaires : 1345. Tests d'intégration sur une base PostgreSQL neuve : 304, dont 4 pour ce départ.
- Parcours réels équipe et vendeur : 24 réussis, 6 non lancés (prévus pour un seul appareil).
- Format, lint, typecheck, build, `pnpm audit` et Gitleaks : ✓.

## 6. Captures d'écran

![Suppression d'une boutique qui a vendu](captures/S9-T31_fermer-boutique-ventes.png)

## 7. Limites connues / dette technique

- **En attente du client** : nom légal du vendeur à garder ou non, délai de 30 jours, commission. Ne fermer aucune boutique ayant vendu
  avant sa réponse : c'est irréversible.
- Dans une ancienne commande, la photo d'un article effacé ne s'affiche plus ; le nom et le prix restent.
- Commandes et traces de plus de dix ans : pas encore d'effacement automatique.
- Les croisements rares (avis ou effacement de compte pendant la fermeture) sont corrigés mais pas testés en simultané.

## 8. Prochaines étapes

- Réponses du client (point 7 de la liste) avant d'ouvrir les ventes.
- Boîte `support@kemdia.com` à créer chez LWS : un message d'essai est revenu « adresse introuvable ».
