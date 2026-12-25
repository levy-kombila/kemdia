# ADR-0077 — Publicités au format 16:5 sur tous les écrans

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Tâche** : S9-T14 (retour après la mise en production) ; complète l'ADR-0072

## Contexte

Sur téléphone et tablette, le cadre était plus haut (5:2) que l'image conseillée (1600 × 500). L'image ne touchait pas le
haut ni le bas : des bandes floues apparaissaient.

## Décision

1. Le cadre garde le rapport 16:5 sur tous les écrans : une image 1600 × 500 touche les quatre bords.
2. Les publicités sans image s'adaptent : textes et bouton plus petits sur téléphone, sous-titre à partir de 768 px.
3. Texte agrandi par le visiteur : la bannière sans image grandit au lieu de couper.

## Conséquences

- La publicité est plus basse sur téléphone (112 px au lieu de 160 sur un écran de 390 px).
- Un titre de plus de 35 caractères environ peut être raccourci par « … » sur un petit téléphone ; le formulaire le dit.
- Une image d'un autre format garde un fond flou sur les bords.

## Alternatives écartées

- **Recadrer l'image sur téléphone** : son texte serait coupé.
- **Une deuxième image pour le téléphone** : deux fichiers à préparer pour chaque publicité ; à revoir si l'équipe le demande.
