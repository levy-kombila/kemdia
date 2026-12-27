# ADR-0093 - Mises à jour majeures ; Prisma reste en 7

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Tâche** : S9-T26

## Contexte

Dependabot propose Next 16.5 (PR 157), Prisma 8 (PR 158), NestJS 12.7 et Helmet 9 (PR 159). Chacune a été essayée séparément.

## Décision

- **Helmet 9, NestJS 12.7.6, Next 16.5.3** : acceptés. Les en-têtes de sécurité de l'API sont identiques.
- **Prisma 8** : refusé. Avec la version 8, `prisma generate` s'arrête dès l'installation (« Prisma 7 command ») ; `PrismaClient`,
  `migrate deploy` et `$queryRaw` n'existent plus. 23 fichiers de l'API et les migrations seraient à réécrire, sans gain pour les
  clients. Dependabot ne propose plus cette version majeure.
- NestJS 12.7 convertit les erreurs du lecteur de requêtes : leur message technique n'est pas renvoyé au client.
- `sharp` passe en 0.35.6 partout, la version demandée par Next 16.5.
- Version imposée de `multer` retirée : NestJS 12.7 demande lui-même la version corrigée (2.5.0).
- Rappels de mise à jour de Next coupés (`agentUpgrade: false`) : ils modifient `AGENTS.md` et peuvent interrompre `next build`.

## Conséquences

- Contrat API, base de données et réglages inchangés.
- Le passage à Prisma 8 sera une tâche à part, à décider avant la fin du support de la version 7.

## Alternatives écartées

- **Fusionner les PR de Dependabot** : la 158 casse l'installation, et les trois modifient le même fichier de versions.
- **Faire cohabiter Prisma 7 et 8** : possible, mais deux outils de base de données à surveiller sans besoin.
