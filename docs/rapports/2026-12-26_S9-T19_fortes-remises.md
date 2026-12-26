# Rapport — S9-T19 : fortes remises et ventes flash

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-26                      |
| **Sprint / tâches**                             | S9 — S9-T19                     |
| **Version**                                     | v0.9.x ; contrat 2.14.0         |
| **Sections du cahier d'architecture modifiées** | §3.56 (nouvelle) — version 4.53 |

## 1. Résumé

L'équipe voit les produits en ligne avec une remise de 70 % ou plus, et les ventes flash ne montrent plus de produit épuisé.

## 2. Fonctionnalités livrées

| Pour   | Ce qui change                                         | Où                   |
| ------ | ----------------------------------------------------- | -------------------- |
| Équipe | Onglet « Fortes remises » et étiquette « à vérifier » | `/equipe/moderation` |
| Équipe | Compteur, caché quand il n'y en a aucune              | `/equipe`            |
| Équipe | Avis, avec le lien pour retirer l'offre               | fiche de modération  |
| Équipe | Prix barré affiché à côté du prix de chaque offre     | `/equipe/fiches/…`   |
| Client | Ventes flash : seulement des produits en stock        | accueil              |

## 3. Décisions techniques

[ADR-0082](../architecture/adr/0082-fortes-remises-ventes-flash.md). Choix : signaler sans bloquer, seuil de 70 %.

« Shop coco » et « M-shop » sont des boutiques de test : leur stock à 0 est voulu, ce n'est pas un défaut.

## 4. Sécurité

Même accès qu'avant : rôle Catalogue et double authentification. Requête SQL avec paramètres. Relecture indépendante (agent
séparé, avant la PR) : 0 critique, 1 haute, 1 moyenne, 4 faibles.

| Problème relevé                                                                   | Correction                               |
| --------------------------------------------------------------------------------- | ---------------------------------------- |
| Haute : offre jamais modérée (fiche commune, remise en vente) absente de la liste | Tri par date de création ; tests         |
| Moyenne : les tests ne voyaient pas ce trou                                       | Deux scénarios et le seuil exact ajoutés |
| Faible : produits des boutiques suspendues comptés « en ligne »                   | Exclus ; test                            |
| Faible : « -70 % » affiché mais non signalé (arrondi)                             | Même arrondi que le client ; test        |
| Faible : prix barré absent de la page où l'on retire une offre                    | Ajouté                                   |
| Faible : ADR-0082 cité mais absent                                                | Écrit                                    |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **716** ✓, site **563** ✓, contrat **34** ✓. Intégration sur une base neuve : **290** ✓.
- Parcours complet de l'équipe dans un navigateur, accessibilité comprise : ✓. Les autres parcours tournent dans la CI.
- `pnpm audit --audit-level high --prod` : aucune faille connue ; Gitleaks v8.30.1 ✓.
- Migrations appliquées avec `psql` sur PostgreSQL 16 (moteur Prisma non téléchargeable ici) ; la CI les rejoue avec Prisma.

## 6. Captures d'écran

![Tableau de bord, liste et fiche](captures/S9-T19_fortes-remises.png)

## 7. Limites connues / dette technique

- Avec les seuls produits de test (stock 0), le bandeau « Ventes flash » disparaît de l'accueil.
- Le site ne sait pas si un prix barré est vrai : c'est l'équipe qui vérifie.
- Pas d'e-mail à l'équipe, pas de bouton « vérifié ».

## 8. Prochaines étapes

- S9-T20 : fermer définitivement une boutique, avec ses produits et ses photos.
