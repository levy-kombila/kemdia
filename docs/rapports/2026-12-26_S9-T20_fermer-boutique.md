# Rapport — S9-T20 : fermer définitivement une boutique

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-26                      |
| **Sprint / tâches**                             | S9 — S9-T20                     |
| **Version**                                     | v0.9.x ; contrat 2.15.0         |
| **Sections du cahier d'architecture modifiées** | §3.57 (nouvelle) — version 4.54 |

## 1. Résumé

Un administrateur peut supprimer une boutique suspendue ou refusée, avec ses produits et ses photos. C'est irréversible.
Aucune vraie boutique n'a été supprimée pendant cette tâche.

## 2. Fonctionnalités livrées

Dans `/equipe/boutiques`, ouvrir la boutique, puis :

1. « Suspendre la boutique » avec un motif : ses produits sont cachés, le vendeur reçoit un e-mail ;
2. « Supprimer définitivement », en tapant le nom exact de la boutique.

## 3. Décisions techniques

[ADR-0083](../architecture/adr/0083-fermeture-definitive-boutique.md). Choix : deux temps, administrateur seulement, refus si la
boutique a eu une commande, fiche partagée gardée avec ses photos.

## 4. Sécurité

Relecture indépendante (agent séparé, avant la PR) : 0 critique, 0 haute, 3 moyennes, 5 faibles.

| Problème relevé                                                         | Correction                                          |
| ----------------------------------------------------------------------- | --------------------------------------------------- |
| Moyenne : ordre des verrous inversé, interblocage possible (erreur 500) | Fiches puis produits ; interblocage : « réessayez » |
| Moyenne : boutique impossible à supprimer après une fusion de fiches    | Garde-photos sans boutique ; test                   |
| Moyenne : garde-photos qui bloquait la fusion de deux fiches            | Il ne compte plus comme une offre ; test            |
| Faible : garde-photos sans photo compté comme un vendeur                | Reconnu par `shop_id = id`, pas par ses photos      |
| Faible : e-mail de suspension perdu si la suppression suit aussitôt     | L'écran demande d'attendre quelques minutes         |
| Faible : texte faux pour un produit vendu par deux boutiques            | Texte corrigé                                       |
| Faible : publicité qui mènerait à une page disparue                     | Rappel à l'écran                                    |
| Faible : ADR-0083 cité mais absent                                      | Écrit                                               |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **718** ✓, site **565** ✓, contrat **34** ✓. Intégration sur une base neuve : **296** ✓, dont refus,
  commande existante, fiche partagée, fusion et double clic.
- Parcours complet de l'équipe dans un navigateur, accessibilité comprise : ✓. Les autres parcours tournent dans la CI.
- `pnpm audit --audit-level high --prod` : aucune faille connue ; Gitleaks v8.30.1 ✓.
- Migrations appliquées avec `psql` sur PostgreSQL 16 (moteur Prisma non téléchargeable ici) ; la CI les rejoue avec Prisma.

## 6. Captures d'écran

![Suppression définitive](captures/S9-T20_suppression.png)

## 7. Limites connues / dette technique

- Un vendeur qui a déjà eu une commande ne peut être que suspendu : à compléter avant l'ouverture des ventes.
- Pas de retour en arrière, sauf par une restauration de toute la base.

## 8. Prochaines étapes

- S9-T21 : boutique officielle Kemdia. Aujourd'hui, aucun écran ne permet de lui ajouter des produits.
- Supprimer « shop coco » et « M-shop » quand cinq vendeurs seront confirmés : par le propriétaire.
