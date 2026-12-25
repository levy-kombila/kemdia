# Rapport — S9-T12 : logo et photo de couverture des boutiques

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-25                      |
| **Sprint / tâches**                             | S9 — S9-T12                     |
| **Version**                                     | v0.9.x ; contrat 2.12.0         |
| **Sections du cahier d'architecture modifiées** | §3.49 (nouvelle) — version 4.46 |

## 1. Résumé

Chaque vendeur ajoute un logo et une photo de couverture. L'équipe les accepte, puis les clients les voient dans
l'annuaire, sur l'accueil et sur la page de la boutique.

## 2. Fonctionnalités livrées

| Pour    | Ce qui change                                                             | Où                                    |
| ------- | ------------------------------------------------------------------------- | ------------------------------------- |
| Vendeur | « Ma boutique » : ajouter, changer, retirer ; état et motif d'un refus    | `/vendeur/boutique`                   |
| Équipe  | Images à examiner en haut de « Boutiques », nombre sur le tableau de bord | `/equipe/boutiques`, `/equipe`        |
| Client  | Logo et couverture sur les cartes et la page de la boutique               | `ShopCard.tsx`, `app/boutique/[slug]` |
| Google  | Une seule adresse pour l'annuaire, quels que soient les filtres           | `app/boutiques/page.tsx`              |

## 3. Décisions techniques

[ADR-0075](../architecture/adr/0075-logo-couverture-boutiques.md).

## 4. Sécurité

Le vendeur n'atteint que sa boutique ; l'équipe a besoin du rôle Catalogue et de la double authentification. Une boutique
suspendue ne montre plus ses images.

### Relecture indépendante (agent séparé, avant la PR) : 0 critique, 0 haute, 2 moyennes, 3 mineures

| Problème relevé                                                           | Correction                                                                                                    |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Moyenne : une image abandonnée par le vendeur pouvait encore être validée | Renvoyer l'image en ligne retire l'autre proposition ; test                                                   |
| Moyenne : une image géante pouvait prendre 250 Mo de mémoire              | 12 mégapixels au plus, 4 images en attente ; test. Limite commune à toutes les images de l'API : à faire (§7) |
| Mineure : résultat de l'envoi non annoncé aux lecteurs d'écran            | Message ajouté                                                                                                |
| Mineure : boutons « Valider » tous identiques pour un lecteur d'écran     | Nom de la boutique ajouté                                                                                     |
| Mineure : messages parlant de « produits » pour une image                 | Corrigés                                                                                                      |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **685** ✓, site **545** ✓, contrat **34** ✓.
- Intégration sur une base PostgreSQL 16 neuve : **272** ✓, dont 4 nouveaux. La CI rejoue tout sur PostgreSQL 18.
- Essai réel dans un navigateur : envoi par le vendeur, image trop petite, validation par l'équipe, affichage au client
  (ordinateur et téléphone), retrait.
- `pnpm audit --audit-level high --prod` : aucune faille connue ; Gitleaks v8.30.1 ✓.

## 6. Captures d'écran

![Ma boutique](captures/S9-T12_vendeur.png)
![Équipe](captures/S9-T12_equipe.png)
![Page de la boutique](captures/S9-T12_boutique.png)

## 7. Limites connues / dette technique

- Les autres envois d'images (produits, pièces d'identité, profil, publicités) acceptent encore 40 mégapixels, chacun avec
  sa file : une limite commune protégerait mieux la mémoire de l'API.
- Pas d'e-mail au vendeur après la décision : il la voit dans « Ma boutique ».
- La couverture est coupée au centre, sans choix du cadrage.

## 8. Prochaines étapes

- Limite commune pour toutes les images de l'API.
- « Suivre cette boutique » et e-mail quand elle ajoute des produits.
