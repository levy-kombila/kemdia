# Rapport — S9-T04 : correctifs de sécurité des dépendances

|                                                 |                                                        |
| ----------------------------------------------- | ------------------------------------------------------ |
| **Date**                                        | 2026-12-24                                             |
| **Sprint / tâches**                             | S9 — S9-T04 (CI bloquée par `pnpm audit` et par Trivy) |
| **Version**                                     | v0.9.x ; contrat 2.9.0 inchangé                        |
| **Sections du cahier d'architecture modifiées** | §3.41 (nouvelle) — version 4.38                        |

## 1. Résumé

De nouvelles failles publiées dans trois paquets amenés par Prisma (`cross-spawn`, `effect`, `mysql2`) bloquaient
l'audit et le scan Trivy de l'image de l'API. Les versions corrigées sont maintenant imposées. Le code de Kemdia ne
change pas.

## 2. Fonctionnalités livrées

| Élément     | Ce qui change                                                                   | Où                                      |
| ----------- | ------------------------------------------------------------------------------- | --------------------------------------- |
| Dépendances | `cross-spawn` 7.0.6 → 7.1.2, `effect` 3.20.0 → 3.22.6, `mysql2` 3.24.6 → 3.27.0 | `pnpm-workspace.yaml`, `pnpm-lock.yaml` |
| Documents   | ADR-0067, cahier §3.41 (version 4.38), ligne S9-T04 du planning, ce rapport     | `docs/`                                 |

Aucun changement de l'API, du site, de la base ni du contrat.

## 3. Décisions techniques

Choix du 2026-12-24 : options recommandées retenues sans t'être reposées.

- tâche numérotée **S9-T04** et non S8-T09 : S8-T09 et ADR-0061 sont déjà pris sur `main` (machines de la CI) ;
- plages **`^`** et non `>=`, pour ne jamais passer à `effect` 4 ou `cross-spawn` 8 ;
- pas d'ajout dans `apps/api/package.json` : l'API n'importe pas ces paquets.

Décision complète : [ADR-0067](../architecture/adr/0067-correctifs-dependances-prisma.md).

## 4. Sécurité

### Relecture indépendante (agent séparé, avant la PR) : 0 critique, 0 haute, 2 moyennes, 2 basses, 2 infos

| Problème relevé                                                                                                                                            | Correction                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Moyenne : la CLI de Prisma embarque ses propres copies d'`effect` 3.20.0 et de l'ancien `cross-spawn`, hors de portée des overrides                        | **Risque accepté** (faible), noté dans l'ADR ; à revoir à chaque nouvelle version de Prisma |
| Moyenne (déjà présente avant) : 1 faille critique et 6 hautes dans les outils de développement (`vite`, `undici`, `parse5`), non vues par la CI (`--prod`) | Hors de cette tâche : absents des images ; tâche dédiée proposée au §8                      |
| Basse : commentaire périmé dans `pnpm-workspace.yaml` (« absent de l'exécution de l'API »)                                                                 | Corrigé                                                                                     |
| Basse : identifiants de failles tronqués et `mysql2` oublié dans les risques de l'ADR                                                                      | Corrigé                                                                                     |
| Info : `cross-spawn` 7.1.2 publié sans attestation de provenance npm                                                                                       | Accepté : même éditeur que 7.0.6, intégrité vérifiée                                        |
| Info : migrations Prisma et Trivy non lancés avant la PR                                                                                                   | Vérifiés par la CI de la PR                                                                 |

Sans problème selon la relecture : seuls les paquets attendus changent dans le lockfile, intégrités identiques au
registre npm, aucun script d'installation, aucun secret, CI non assouplie.

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **670** ✓, site **505** ✓, contrat **34** ✓.
- Intégration sur une base PostgreSQL neuve : **262** ✓ (PostgreSQL 16, migrations SQL appliquées avec `psql` ; la CI
  rejoue le tout sur PostgreSQL 18 avec Prisma).
- `pnpm audit --audit-level high --prod` : 1 critique et 4 hautes → **0** (9 moyennes, sous le seuil).
- Gitleaks v8.30.1 : ✓.

## 6. Captures d'écran

Sans objet (aucun changement visible).

## 7. Limites connues / dette technique

- Trivy et `db:check` n'ont pas pu être lancés avant la PR (outils non accessibles depuis l'environnement de travail) :
  ils sont vérifiés par la CI de la PR.
- 9 failles moyennes restantes : 7 dans `next` (corrigées en 16.4.5) et 2 dans `semver`.
- Copies internes à la CLI de Prisma non remplacées (voir §4).
- Overrides à retirer quand Prisma livrera les versions corrigées.

## 8. Prochaines étapes

- Aucune migration. Après la fusion, attendre « Déploiement DÉMO (Render) ».
- Mettre à jour les outils de développement `vite` (8.3.7), `undici` (8.12.2) et `parse5` (8.1.1), en commençant par
  regarder la PR Dependabot #131.
- Mettre `next` à jour en 16.4.5 ou plus dans une tâche dédiée.
- Vérifier les PR Dependabot ouvertes, puis le référencement de kemdia.com.
