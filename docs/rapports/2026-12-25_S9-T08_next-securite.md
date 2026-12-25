# Rapport — S9-T08 : `next` et outils à jour

|                                                 |                                    |
| ----------------------------------------------- | ---------------------------------- |
| **Date**                                        | 2026-12-25                         |
| **Sprint / tâches**                             | S9 — S9-T08                        |
| **Version**                                     | v0.9.x ; contrat 2.11.0 (inchangé) |
| **Sections du cahier d'architecture modifiées** | §3.48 (nouvelle) — version 4.45    |

## 1. Résumé

Les 9 failles moyennes de la production sont corrigées : il n'en reste aucune connue. Rien ne change à l'écran.

## 2. Fonctionnalités livrées

| Paquet   | Avant         | Après        | Part en production |
| -------- | ------------- | ------------ | ------------------ |
| `next`   | 16.4.3        | 16.4.6       | Oui                |
| `semver` | 7.8.5, 6.3.1  | 7.8.6, 6.3.2 | Oui                |
| `vite`   | 8.3.2         | 8.3.8        | Non                |
| `undici` | 8.11.2        | 8.14.1       | Non                |
| `parse5` | 8.0.1         | 8.1.1        | Non                |
| `qs`     | 6.16.0/6.16.1 | 6.17.2       | Oui                |

Le guide de production explique aussi comment n'avoir qu'une seule adresse pour Google.

## 3. Décisions techniques

[ADR-0074](../architecture/adr/0074-next-1646.md).

## 4. Sécurité

`pnpm audit --prod` : 9 moyennes avant, **0** après. Audit complet : 1 critique et plusieurs hautes dans les outils
avant, 2 moyennes après.

### Relecture indépendante (agent séparé, avant la PR) : 0 critique, 0 haute, 0 moyenne, 3 mineures

| Problème relevé                                                            | Correction                                                    |
| -------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `next` n'envoie plus la taille des fichiers téléchargés (factures, photos) | Acceptée : le fichier arrive entier, sans pourcentage affiché |
| `minimatch` : 2 failles moyennes, outils seulement (déjà présentes)        | Attendre ESLint 10 pour le site                               |
| Règle `deepmerge-ts` devenue inutile dans `pnpm-workspace.yaml`            | À retirer avec la prochaine mise à jour de Prisma             |

Les 985 paquets du fichier de verrouillage ont été comparés un par un au registre npm : identiques.

## 5. Qualité

- Format, lint, typecheck et build : ✓. Trois constructions du site de suite, sans `SecurityFatalError`.
- Tests unitaires : API **684** ✓, site **543** ✓, contrat **34** ✓.
- Intégration sur une base PostgreSQL 16 neuve : **268** ✓. La CI rejoue tout sur PostgreSQL 18.
- Bout en bout en local, site construit pour la production : **54** parcours ✓ (catalogue, partage, photos, sécurité).
- Gitleaks v8.30.1 ✓.

## 6. Captures d'écran

Aucun changement visible.

## 7. Limites connues / dette technique

- `next` 16.5 est sorti : à faire dans une tâche à part.
- `SITE_URL` et l'adresse réelle (`www`) ne sont pas les mêmes : réglage Render à faire par l'utilisateur (guide, étape 8).

## 8. Prochaines étapes

- Mettre `SITE_URL` sur l'adresse qui reste affichée, puis envoyer le plan du site à Google.
- Logo et photo de couverture des boutiques.
