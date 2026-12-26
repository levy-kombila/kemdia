# Rapport - S9-T26 : mises à jour majeures

|                                                 |                           |
| ----------------------------------------------- | ------------------------- |
| **Date**                                        | 2026-12-26                |
| **Sprint / tâches**                             | S9 - S9-T26               |
| **Version**                                     | v0.9.x ; contrat inchangé |
| **Sections du cahier d'architecture modifiées** | §3.66 et §4, version 4.64 |

## 1. Résumé

Quatre mises à jour majeures essayées à part : trois acceptées, une refusée (Prisma 8).

## 2. Fonctionnalités livrées

| Outil  | Avant  | Après  | Résultat                                                         |
| ------ | ------ | ------ | ---------------------------------------------------------------- |
| Helmet | 8.3    | 9.0    | Accepté, en-têtes de sécurité de l'API identiques                |
| NestJS | 12.2   | 12.7.6 | Accepté, sans changement de code                                 |
| Next   | 16.4.6 | 16.5.3 | Accepté, sans changement de code ; rappels de mise à jour coupés |
| Prisma | 7.10.1 | 7.10.1 | Version 8 refusée : l'installation de l'API échoue dès le départ |

## 3. Décisions techniques

[ADR-0093](../architecture/adr/0093-mises-a-jour-majeures.md). Remplace les PR 157, 158 et 159 de Dependabot.

## 4. Sécurité

Relecture indépendante (agent séparé, avant la PR) : aucun problème bloquant.

| Problème relevé                                                                                                                                             | Correction                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Faible : avec NestJS 12.7, l'API renvoyait des messages techniques en anglais (requête trop grosse, format inconnu), dont un recopiait un en-tête du client | Message supprimé, trois vérifications ajoutées                                  |
| Faible : deux versions de `sharp` (traitement des photos)                                                                                                   | 0.35.6 partout                                                                  |
| Faible : trois petits paquets publiés depuis un ou deux jours (`file-type`, demandé par NestJS)                                                             | Accepté : auteur habituel, provenance npm attestée, aucun script d'installation |
| Information : la règle Dependabot sur Prisma                                                                                                                | Les versions 7.x corrigées restent proposées                                    |

## 5. Qualité

- Après chaque mise à jour : tests de l'outil concerné. À la fin, tout l'ensemble.
- Tests unitaires : 1343. Tests d'intégration sur une base PostgreSQL neuve : 301.
- Parcours réels, téléphone et ordinateur : 106 réussis, 10 non lancés (prévus pour un seul appareil ou un réglage absent ici).
- Performance : 5 pages sur 5 dans le budget.
- Format, lint, typecheck, build, `pnpm audit --audit-level high --prod` et Gitleaks v8.30.1 : ✓.

## 6. Captures d'écran

Aucune : rien ne change à l'écran.

## 7. Limites connues / dette technique

- Prisma 8 sera un vrai chantier : 23 fichiers de l'API et les migrations à reprendre. Rien d'urgent.
- Deux failles moyennes dans `minimatch`, un outil de vérification du code : absent du site et de l'API en ligne.

## 8. Prochaines étapes

- Fermer les PR 157, 158 et 159 après la fusion.
- Point 4 de la liste : réglages Render, avec accord avant tout changement.
