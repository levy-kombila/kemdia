# ADR-0075 — Logo et photo de couverture des boutiques

- **Statut** : Accepté
- **Date** : 2026-12-25
- **Tâche** : S9-T12

## Contexte

Toutes les boutiques avaient le même pictogramme. Un vendeur veut que ses clients reconnaissent la sienne.

## Décision

1. Un logo (400 × 400, entier sur fond blanc) et une couverture (1600 × 400, recadrée au centre) par boutique active.
2. **Rien n'est public sans l'accord de l'équipe Catalogue** : une image peut copier une marque ou montrer un numéro de
   téléphone. L'ancienne image reste en ligne pendant l'examen. Un refus a un motif, montré au vendeur.
3. La décision porte sur la version vue ; une image changée entre-temps répond « rechargez ». Personne ne décide pour sa
   propre boutique. Tout est journalisé (`shop.image_changed`).
4. Images réencodées en WebP sans métadonnées, 512 Ko au plus, gardées dans PostgreSQL comme les photos (ADR-0035).
5. 12 mégapixels au plus et 4 images en attente : l'API n'a que 512 Mo de mémoire.

## Conséquences

- Contrat 2.12.0 ; une migration (nouvelle table, deux colonnes facultatives, aucune donnée réécrite).
- Environ 0,3 Mo par boutique dans la base gratuite (1 Go).
- Déployer l'API avant le site (la CI le fait) ; pour revenir en arrière, le site avant l'API.

## Alternatives écartées

- **Publier tout de suite, contrôler après** : un faux logo de marque serait vu par des clients.
- **Un seul fichier que le vendeur recadre à l'écran** : plus long à faire ; à revoir si les vendeurs le demandent.
