# ADR-0094 - Une seule adresse publique : www.kemdia.com

- **Statut** : Accepté ; complète [ADR-0068](0068-vitrine-production-render.md)
- **Date** : 2026-12-27
- **Tâche** : S9-T29

## Contexte

Le site répondait aussi à `kemdia-1.onrender.com`, et le guide de production écrivait `kemdia.com` sans `www`. Google pouvait voir
deux fois le même site, et le guide donnait des valeurs différentes de celles de Render.

## Décision

- Adresse unique : `https://www.kemdia.com`, pour `SITE_URL` (site), `PUBLIC_SITE_URL` (API) et `DEMO_URL` (GitHub).
- L'adresse `onrender.com` du site est désactivée par le propriétaire. Celle de l'API reste active : c'est la seule.

## Conséquences

- Les anciens liens vers `kemdia-1.onrender.com` ne marchent plus.
- Si le domaine a un problème, réactiver `onrender.com` dans Render redonne un accès au site. Si la panne dure, changer aussi
  `DEMO_URL`, `SITE_URL` et `PUBLIC_SITE_URL`.
- Le guide du futur serveur ([deploiement.md](../../guides/deploiement.md)) garde `kemdia.com` : à aligner quand il servira.

## Alternatives écartées

- **`kemdia.com` sans `www`** : il faudrait retirer puis rajouter le domaine dans Render, avec une coupure du site.
- **Garder `onrender.com`** : deux adresses pour le même contenu.
