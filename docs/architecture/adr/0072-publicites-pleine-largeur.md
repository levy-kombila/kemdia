# ADR-0072 — Publicités : adresse neutre et bannière pleine largeur

- **Statut** : Accepté
- **Date** : 2026-12-25
- **Tâche** : S9-T10 (retour après la mise en production)

## Contexte

- L'enregistrement d'une publicité et l'envoi de son image échouaient encore après S9-T09. Cause trouvée par
  l'utilisateur : son bloqueur de publicité. Liste FR contient la règle `/publicites/*` : la demande ne quittait jamais le
  navigateur. Désactiver le bloqueur a suffi.
- Sur l'accueil, la publicité partageait un petit carrousel entre le menu et l'encart du compte. Les grands sites
  marchands la montrent sur toute la largeur.

## Décision

1. Page de l'équipe à `/equipe/a-la-une` ; l'ancienne adresse redirige. Le mot « Publicités » reste à l'écran : seules les
   adresses comptent. Les messages de réussite dans l'adresse changent aussi.
2. Un test refuse tout dossier de page nommé « publicite », « pub », « ads », « banniere », etc.
3. Publicités sur toute la largeur, en haut de l'accueil, dans leur propre carrousel. Taille idéale : 1600 × 500. Les
   bannières habituelles restent dessous ; sans publicité, l'accueil ne change pas.
4. Sans image, un dessin par événement, en tracés dans la page (aucun fichier à télécharger).
5. Image trop petite : le message donne sa taille et le minimum, 600 × 300 pour une publicité.

## Conséquences

- Aucun changement de l'API, de la base (tables déjà créées en S9-T07) ni des réglages Render.
- Une image préparée en 1600 × 930 reste entière, avec un fond flou sur les côtés.
- Les nouveaux essais de S9-T09 restent utiles quand le site redémarre.

## Alternatives écartées

- **Demander de désactiver le bloqueur** : à refaire pour chaque membre de l'équipe.
- **Recadrer l'image** : elle porte souvent du texte, qui serait coupé.
