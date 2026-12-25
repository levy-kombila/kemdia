# ADR-0070 — Publicités de l'accueil gérées par l'équipe

- **Statut** : Accepté
- **Date** : 2026-12-25
- **Tâche** : S9-T07 (demande du client)

## Contexte

Les bannières de l'accueil étaient écrites dans le code : une publicité pour Noël demandait un développeur et une mise
en production.

## Décision

1. Nouveau module `marketing` de l'API (schéma PostgreSQL du même nom) et page `/equipe/publicites`, pour l'équipe
   Catalogue et l'administrateur, avec la double authentification. Chaque changement est journalisé (`banner.changed`).
2. Une publicité a un événement (Noël, Nouvel An, Indépendance, promotions, annonce), un titre, et au choix un texte, un
   lien, un bouton, des dates et une image. Des modèles remplissent le texte et les dates de la fête en cours ou à venir.
3. Elle s'affiche seule entre ses dates (jours compris, heure de Libreville), sans tâche planifiée : le calcul se fait à
   la lecture.
4. Image : montrée entière, jamais coupée, sur un fond flou. Réencodée comme les photos des vendeurs (ADR-0035), gardée
   dans PostgreSQL. Sans image : les couleurs et le dessin de l'événement.
5. Le lien reste sur Kemdia (contrat, domaine et base) : une publicité ne peut envoyer personne vers un autre site.
6. Accueil : publicités d'abord (5 au plus, la plus récente en premier), complétées jusqu'à 4 par les bannières
   habituelles. Lues par le site avec 60 s de mémoire ; si l'API est en panne, l'accueil garde ses bannières habituelles.

Choix du 2026-12-25 : options recommandées retenues sans être reposées (ta demande du 2026-10-23).

## Conséquences

- Contrat 2.11.0, une migration (nouvelles tables seulement, aucune donnée existante touchée).
- La mémoire du site est commune à ses pages et à ses routes (`globalThis`) : un changement est visible tout de suite
  avec une seule instance du site, en 60 s au plus avec plusieurs.

## Alternatives écartées

- **Images dans le dépôt Git** : chaque publicité demanderait encore un développeur.
- **Service d'images externe** : un compte et un coût de plus, inutile pour 30 images au plus.
- **Régie publicitaire (Google Ads)** : traceurs, consentement et perte de vitesse ; autre besoin.
