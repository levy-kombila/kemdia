# ADR-0079 — Présentation du site dans Google

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Tâche** : S9-T16 (capture de l'utilisateur)

## Contexte

La recherche « kemdia » montre le centre d'aide, avec une icône orange qui n'est pas celle du site et un texte qui commence
par « KKemdia.com ». `/favicon.ico` répondait 404, Google lisait le carré « K » du logo, et le centre d'aide était vide.

## Décision

1. `favicon.ico` en 16, 32 et 48 px, icône iPhone, en plus du SVG.
2. Logo exclu des extraits (`data-nosnippet`).
3. Accueil : un `h1` et les données structurées du nom, du logo et du téléphone.
4. Une description vraie par page d'information : rien sur le paiement ni la livraison tant que les ventes sont fermées.
5. Centre d'aide avec sept réponses sur ce qui existe déjà.

## Conséquences

- L'effet se voit après un nouveau passage de Google : quelques jours à plusieurs semaines. On ne peut pas le forcer.
- L'icône orange vient sans doute d'une ancienne page du domaine, gardée par Google : supposé, pas vérifié.

## Alternatives écartées

- **Cacher le centre d'aide à Google** : la page est utile ; il fallait la remplir.
