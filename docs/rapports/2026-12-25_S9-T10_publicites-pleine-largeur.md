# Rapport — S9-T10 : publicités en pleine largeur, à une adresse neutre

|                                                 |                                                  |
| ----------------------------------------------- | ------------------------------------------------ |
| **Date**                                        | 2026-12-25                                       |
| **Sprint / tâches**                             | S9 — S9-T10 (retour après la mise en production) |
| **Version**                                     | v0.9.x ; contrat 2.11.0 (inchangé)               |
| **Sections du cahier d'architecture modifiées** | §3.44, §3.46 (nouvelle), §5.6 — version 4.43     |

## 1. Résumé

Les publicités s'enregistrent même avec un bloqueur de publicité, et s'affichent en grand en haut de l'accueil.

## 2. Fonctionnalités livrées

| Élément       | Ce qui change                                                         | Où                                      |
| ------------- | --------------------------------------------------------------------- | --------------------------------------- |
| Adresse       | `/equipe/publicites` devient `/equipe/a-la-une` ; l'ancienne redirige | `app/equipe/a-la-une`, `next.config.ts` |
| Accueil       | Publicités sur toute la largeur, au-dessus des bannières habituelles  | `TopBanners.tsx`, `BannerSlide.tsx`     |
| Dessins       | Un décor par événement quand il n'y a pas d'image                     | `BannerDecor.tsx`                       |
| Image refusée | Le message donne la taille de l'image et le minimum (600 × 300)       | `PhotoUploader.tsx`                     |

## 3. Décisions techniques

[ADR-0072](../architecture/adr/0072-publicites-pleine-largeur.md). **Cause des erreurs** : la règle `/publicites/*` de Liste
FR, utilisée par des bloqueurs de publicité. La demande ne quittait pas le navigateur. Ni Render, ni la base n'étaient en
cause. Trouvé par l'utilisateur, confirmé dans la liste.

## 4. Sécurité

Rôle, double authentification, contrôle d'origine et journal d'audit inchangés. La redirection reste toujours sur Kemdia.

### Relecture indépendante (agent séparé, avant la PR) : 0 critique, 0 haute, 3 moyennes, 6 mineures

| Problème relevé                                                             | Correction                                                   |
| --------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Moyenne : texte long rogné sur tablette, points posés sur le bouton         | Bannière plus haute sous 1024 px, place réservée en bas      |
| Moyenne : sous-titre plus limité à 2 lignes                                 | Règle d'affichage corrigée                                   |
| Moyenne : deux carrousels défilaient en même temps                          | Celui du bas ne défile plus seul quand il y a des publicités |
| Mineure : image très allongée acceptée, puis refusée par l'API              | Refusée tout de suite, avec un message                       |
| Mineure : « remplit toute la bannière » faux sur téléphone                  | « Sur ordinateur »                                           |
| Mineure : petit texte caché sur téléphone sans le dire                      | Écrit dans le guide                                          |
| Mineure : photo du bas moins prioritaire même si la publicité est un dessin | Priorité gardée dans ce cas                                  |
| Mineure : largeur d'image annoncée trop grande                              | Corrigée                                                     |
| Mineure : documents à préciser                                              | Corrigés                                                     |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **684** ✓, site **535** ✓, contrat **34** ✓.
- Intégration sur une base PostgreSQL 16 neuve : **268** ✓. La CI rejoue tout sur PostgreSQL 18.
- Essai réel dans un navigateur, avec les règles de Liste FR et d'EasyList appliquées aux demandes : ancienne adresse
  bloquée, nouvelle page **0 demande bloquée** sur 844 (création, image, enregistrement, accueil).
- Affichage vérifié à 360, 390, 640, 1024 et 1905 px.
- `pnpm audit --audit-level high --prod` : 0 haute ou critique (9 moyennes, voir S9-T08) ; Gitleaks v8.30.1 ✓.

## 6. Captures d'écran

![Accueil](captures/S9-T10_accueil.png)
![Téléphone](captures/S9-T10_telephone.png)
![Page de l'équipe avec une image d'essai](captures/S9-T10_equipe.png)

## 7. Limites connues / dette technique

- D'autres listes de blocage peuvent avoir d'autres règles : seules Liste FR et EasyList (règles générales) ont été essayées.
- Pas de bouton pause sur le carrousel (pause au survol et au toucher seulement), et points peu visibles sur fond jaune :
  défauts déjà présents.
- Une seule image pour téléphone et ordinateur : écrire le texte en gros.

## 8. Prochaines étapes

- S9-T08 : `next` en 16.4.5 ou plus.
