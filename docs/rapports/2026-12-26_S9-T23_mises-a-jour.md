# Rapport - S9-T23 : mises à jour regroupées et port 443 de la CI

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-26                      |
| **Sprint / tâches**                             | S9 - S9-T23                     |
| **Version**                                     | v0.9.x ; contrat inchangé       |
| **Sections du cahier d'architecture modifiées** | §3.61 (nouvelle) - version 4.58 |

## 1. Résumé

Les cinq mises à jour Dependabot sont dans une seule PR. Les contrôles ZAP réessaient seuls quand le port 443 est occupé.

## 2. Fonctionnalités livrées

| Élément           | Version                                                                                      | Remplace |
| ----------------- | -------------------------------------------------------------------------------------------- | -------- |
| Actions GitHub    | setup-node 7.2.0, pnpm 6.1.1, docker/login 4.8.0, CodeQL 4.39.7, revue des dépendances 5.0.1 | PR 127   |
| Image Caddy       | 2.11.9 (`2-alpine`)                                                                          | PR 123   |
| Image PostgreSQL  | 18.7 (`18-alpine`)                                                                           | PR 113   |
| `lucide-react`    | 1.61.0 → 1.96.0 (icônes)                                                                     | PR 117   |
| `swagger-ui-dist` | 5.33.1 → 5.36.0 (documentation de l'API)                                                     | PR 116   |

## 3. Décisions techniques

[ADR-0087](../architecture/adr/0087-mises-a-jour-regroupees.md). Choix : une seule PR, versions npm plus récentes que celles
proposées en novembre, six essais pour Caddy.

## 4. Sécurité

Relecture indépendante (agent séparé, avant la PR) : 0 critique, 1 importante, 2 mineures.

| Problème relevé                                                                           | Correction                                       |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Importante : image PostgreSQL de Dependabot en 18.6, alors que la 18.7 corrige 52 failles | Image 18.7, empreinte lue dans le dépôt officiel |
| Mineure : filtres `libc` perdus dans `pnpm-lock.yaml` (image de l'API plus lourde)        | Filtres remis                                    |
| Mineure : le diagnostic du port ignorait l'UDP                                            | UDP ajouté                                       |

Les empreintes des actions et des deux images ont été comparées à leurs dépôts officiels. Aucune source inattendue dans le fichier
des versions.

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **721** ✓, site **573** ✓, contrat **34** ✓. Intégration sur une base neuve : **298** ✓.
- Images Caddy et PostgreSQL : essayées par la CI (Docker absent de l'espace de travail).
- `pnpm audit --audit-level high --prod` et Gitleaks v8.30.1 : ✓.

## 6. Captures d'écran

Aucune : rien ne change à l'écran.

## 7. Limites connues / dette technique

- Le programme qui occupe le port 443 reste à identifier : le journal le dira au prochain cas.

## 8. Prochaines étapes

- S9-T03 : espace vendeur et équipe plus complet (tableaux, indicateurs).
- S9-T25 : lien « Installer l'application » plus visible que dans le pied de page.
