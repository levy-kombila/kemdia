# Rapport — S9-T14 : publicités sur téléphone

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-26                      |
| **Sprint / tâches**                             | S9 — S9-T14                     |
| **Version**                                     | v0.9.x ; contrat inchangé       |
| **Sections du cahier d'architecture modifiées** | §3.51 (nouvelle) — version 4.48 |

## 1. Résumé

Sur téléphone, l'image d'une publicité remplit maintenant tout son cadre, sans bandes floues en haut et en bas.

## 2. Fonctionnalités livrées

- Même format, 1600 × 500, sur téléphone, tablette et ordinateur.
- Publicités sans image adaptées à ce cadre plus bas ; points du carrousel plus près du bord sur téléphone.
- Conseils mis à jour dans le formulaire de l'équipe (taille de l'image, longueur du titre).

## 3. Décisions techniques

[ADR-0077](../architecture/adr/0077-format-publicites-telephone.md).

## 4. Sécurité

Aucun changement des liens, des droits ni de l'API. Relecture indépendante (agent séparé, avant la PR) : 0 critique,
0 haute, 1 moyenne, 1 faible.

| Problème relevé                                                | Correction                                       |
| -------------------------------------------------------------- | ------------------------------------------------ |
| Moyenne : texte coupé si le visiteur double la taille du texte | La bannière sans image grandit ; vérifié à 200 % |
| Faible : titre long raccourci sur un petit téléphone           | Conseil de 35 caractères dans le formulaire      |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **697** ✓, site **546** ✓, contrat **34** ✓. Intégration sur une base neuve : **272** ✓.
- Essai dans un vrai navigateur, 5 publicités, à 320, 390, 640, 768 et 1366 px de large : l'image remplit le cadre, aucun
  texte ne sort. À 320 px, deux titres sont raccourcis par « … ».
- `pnpm audit --audit-level high --prod` : aucune faille connue ; Gitleaks v8.30.1 ✓.

## 6. Captures d'écran

![Accueil sur téléphone](captures/S9-T14_telephone.png)

## 7. Limites connues / dette technique

- Une image d'un autre format que 1600 × 500 garde des bords flous.

## 8. Prochaines étapes

- « Suivre cette boutique » et e-mail au client quand elle ajoute des produits.
