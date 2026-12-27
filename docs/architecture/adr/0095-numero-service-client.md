# ADR-0095 - Numéro du service client

- **Statut** : Accepté ; complète [ADR-0068](0068-vitrine-production-render.md)
- **Date** : 2026-12-27
- **Tâche** : S9-T30 (demande du propriétaire)

## Contexte

Le propriétaire a choisi un nouveau numéro pour le service client.

## Décision

- Nouveau numéro : +241 60 07 63 77, dans `SITE.supportPhone`, seul endroit où il est écrit.
- L'ancien numéro est retiré du site et masqué dans les captures des rapports.

## Conséquences

- Les résultats de Google se mettent à jour à sa prochaine visite.

## Alternatives écartées

- **Une variable Render** : un réglage de plus à tenir à jour, pour une valeur qui change rarement.
