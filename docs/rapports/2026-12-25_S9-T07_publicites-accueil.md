# Rapport — S9-T07 : publicités de l'accueil

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-25                      |
| **Sprint / tâches**                             | S9 — S9-T07 (demande du client) |
| **Version**                                     | v0.9.x ; contrat 2.11.0         |
| **Sections du cahier d'architecture modifiées** | §3.44 (nouvelle) — version 4.41 |

## 1. Résumé

L'équipe ajoute, programme et retire elle-même les publicités de l'accueil, avec ou sans image, sans toucher au code.

## 2. Fonctionnalités livrées

| Élément             | Ce qui change                                                                  | Où                            |
| ------------------- | ------------------------------------------------------------------------------ | ----------------------------- |
| Page « Publicités » | Liste, création, modification, aperçu, image, suppression                      | `/equipe/publicites`          |
| Événements          | Noël, Nouvel An, Indépendance, promotions, annonce : texte et dates préremplis | `lib/banners/presets.ts`      |
| Dates               | La publicité apparaît et disparaît seule (heure de Libreville)                 | `marketing/domain/banner.ts`  |
| Accueil             | Publicités d'abord, bannières habituelles ensuite                              | `BannerSlide.tsx`, `Hero.tsx` |

Mode d'emploi : [publicites.md](../guides/publicites.md).

## 3. Décisions techniques

[ADR-0070](../architecture/adr/0070-publicites-accueil.md). Options recommandées retenues sans t'être reposées.

## 4. Sécurité

Rôle Catalogue ou administrateur, double authentification, journal d'audit, image réencodée sans métadonnées.

### Relecture indépendante (agent séparé, avant la PR) : 0 critique, 0 haute, 4 moyennes, 6 mineures

| Problème relevé                                                           | Correction                                                                           |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Moyenne : envoi d'image coupé à 5 s alors que l'API peut l'enregistrer    | Délai multiplié par 4 ; mémoire du site vidée même en cas de délai dépassé           |
| Moyenne : un lien « /.//autre-site » passait le filtre                    | Chemins simples seulement, même règle dans le contrat, le domaine et la base ; tests |
| Moyenne : publicité terminée encore montrée après une période sans visite | Date de fin vérifiée à l'affichage ; liste de plus de 5 min relue d'abord ; test     |
| Moyenne : contour du clavier coupé sur une image                          | Anneau dessiné à l'intérieur, vérifié à l'écran                                      |
| Mineure : ajouter une image effaçait un texte non enregistré              | Le formulaire ne dépend plus de l'image                                              |
| Mineure : lien sans texte de bouton jamais cliquable                      | Bouton « Découvrir » par défaut                                                      |
| Mineure : texte long trop haut sur téléphone                              | Tailles réduites, lignes limitées                                                    |
| Mineure : image lue en base même si le visiteur l'a déjà                  | Empreinte lue d'abord                                                                |
| Mineure : date « 0000-01-01 »                                             | Années de 2020 à 2099                                                                |
| Mineure : message « photo » dans l'espace équipe                          | Texte neutre                                                                         |

Trouvé pendant l'essai réel et corrigé : après l'envoi d'une image, l'accueil gardait l'ancienne version pendant 60 s.

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **684** ✓, site **523** ✓, contrat **34** ✓.
- Intégration sur une base PostgreSQL 16 neuve : 267 sur **268** au passage complet ; l'échec venait d'une date du test (année 2999, désormais refusée). Test corrigé et fichier rejoué : 4 sur 4 ✓. La CI rejoue tout sur PostgreSQL 18.
- Essai réel dans un navigateur : création, lien refusé, image, accueil sur 1366 et 390 px, retrait, suppression.
- `pnpm audit --audit-level high --prod` : 0 haute ou critique (9 moyennes) ; Gitleaks v8.30.1 ✓.

## 6. Captures d'écran

![Accueil avec une image d'essai](captures/S9-T07_accueil-image.png)
![Accueil sans image, thème Noël](captures/S9-T07_accueil-theme.png)
![Page de l'équipe](captures/S9-T07_equipe-publicite.png)

## 7. Limites connues / dette technique

- Les 3 bannières habituelles restent dans le code ; 4 publicités en ligne les remplacent toutes.
- Pas d'ordre au choix : la plus récente passe en premier.
- Pas de test de bout en bout en CI pour cette page (tests d'intégration et essai réel).
- Une seule image pour téléphone et ordinateur : écrire le texte en gros.

## 8. Prochaines étapes

- Mettre `next` à jour en 16.4.5 ou plus : la version actuelle arrête parfois la construction du site (`SecurityFatalError`).
- Suite de la mise en production : [guide](../guides/production-render.md).
