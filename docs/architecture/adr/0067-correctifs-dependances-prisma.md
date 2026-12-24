# ADR-0067 — Correctifs de sécurité des sous-dépendances de Prisma

- **Statut** : Accepté
- **Date** : 2026-12-24
- **Tâche** : S9-T04 (CI de `main` bloquée par l'audit et par Trivy)

## Contexte

Le 2026-12-24, deux contrôles échouent sur `main` : « Audit des dépendances (pnpm audit) » et le scan Trivy de l'image
de l'API. Prisma 7.10.1 amène trois paquets dont des failles viennent d'être publiées :

| Paquet        | Version | Gravité          | Faille                                                                                                             | Corrigé en |
| ------------- | ------- | ---------------- | ------------------------------------------------------------------------------------------------------------------ | ---------- |
| `cross-spawn` | 7.0.6   | critique, hautes | Injection de commandes et d'arguments sous Windows (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f) | 7.1.1      |
| `effect`      | 3.20.0  | haute            | Déni de service par expression régulière (GHSA-7589-6fvf-x4pw)                                                     | 3.22.1     |
| `mysql2`      | 3.24.6  | haute            | Injection SQL, mode `NO_BACKSLASH_ESCAPES` (GHSA-f763-mv98-7rv9)                                                   | 3.25.0     |

Ces paquets viennent de l'outil en ligne de commande de Prisma (migrations), pas du code de Kemdia. L'image de l'API
les contient, car elle exécute aussi les migrations. Kemdia n'utilise pas MySQL.

## Décision

1. Imposer les versions corrigées dans `overrides` (`pnpm-workspace.yaml`) : `mysql2: ^3.25.0`, `effect: ^3.22.1`,
   `cross-spawn: ^7.1.1`.
2. Utiliser **`^` et non `>=`** : `effect` 4 et `cross-spawn` 8 sont déjà publiés ; `>=` laisserait passer une version
   majeure que Prisma ne prend pas en charge.
3. Ne pas ajouter ces paquets aux dépendances directes de `apps/api` : son code ne les importe pas.

Choix du 2026-12-24 : options recommandées retenues sans être reposées (ta demande du 2026-10-23).

## Conséquences

- Au 2026-12-24, plus aucune faille haute ou critique dans `pnpm audit --prod`.
- Ces lignes seront à retirer quand Prisma livrera lui-même ces versions.

### Risques acceptés

- Prisma demande exactement `effect` 3.20.0 et `mysql2` 3.24.4, et reçoit 3.22 et 3.27 : mêmes versions majeures,
  vérifiées par les migrations de la CI (base vide et image de l'API).
- La CLI de Prisma embarque dans son propre fichier (`build/cli.js`) des copies d'`effect` 3.20.0 et de l'ancien code de
  `cross-spawn`, que les overrides ne remplacent pas. Seule une nouvelle version de Prisma les corrigera. Risque
  faible : la faille de `cross-spawn` ne touche que Windows (l'image est sous Alpine), et la CLI ne reçoit aucune
  donnée des visiteurs.
- 9 failles moyennes restent, sous le seuil de blocage : 7 dans `next` (corrigées en 16.4.5), 2 dans `semver`.

## Alternatives écartées

- **Ignorer ces failles dans Trivy et l'audit** : masque le problème.
- **Ajouter `effect` et `mysql2` à `apps/api/package.json`** : ne change pas la version utilisée par Prisma, et ajoute
  des dépendances inutiles.
- **Mettre à jour Prisma ou Next.js ici** : changement plus large, à faire dans une tâche dédiée.
