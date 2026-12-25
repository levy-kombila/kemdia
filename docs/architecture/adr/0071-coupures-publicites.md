# ADR-0071 — Publicités : supporter une coupure du site

- **Statut** : Accepté
- **Date** : 2026-12-25
- **Tâche** : S9-T09 (erreurs vues en production)
- **Précision** : la vraie cause était un bloqueur de publicité, voir [ADR-0072](0072-publicites-pleine-largeur.md)

## Contexte

En production, l'enregistrement d'une publicité a affiché « Une erreur est survenue », et l'ajout d'une image « Service
momentanément indisponible ». Une réponse 502 simulée à la place du site redonne exactement ces deux écrans. Render en
envoie quand le site redémarre (nouvelle version, réveil de l'offre gratuite). Le formulaire des publicités était le seul
à ne pas prévoir ce cas : la page d'erreur le remplaçait et le texte saisi était perdu.

## Décision

1. **Image** : 3 nouveaux essais automatiques (après 3, 10 et 20 s) si la réponse ne vient pas de Kemdia. Sans risque :
   une image remplace la précédente. Les essais s'arrêtent si la page est quittée.
2. **Formulaire** : pas de nouvel essai automatique (une création pourrait partir deux fois). Un message, texte gardé.
3. **Page ouverte avant une mise en ligne** : message à part, car seul un rechargement la répare.
4. **Relais des photos** (équipe et vendeurs) : une API injoignable donne « réessayez », plus « votre session a expiré ».
5. Le message d'échec donne le code de l'erreur, pour retrouver la cause plus vite.

## Conséquences

- Aucun changement de l'API (contrat 2.11.0) ni des réglages Render.
- Si la première réponse s'est perdue, le journal d'audit peut avoir une ligne « image ajoutée » de plus.

## Alternatives écartées

- **Limiter la mémoire du site** : environ 325 Mo mesurés sur les 512 Mo de l'offre gratuite, avec 256 Mo pour Node.
  Rien ne montre que la mémoire est en cause.
- **Clé fixe pour les actions serveur** (`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`) : un secret de plus à la construction ; à
  revoir si le cas revient souvent.
- **Site sur une offre payante** : supprimerait la mise en veille, pas les mises en ligne ; décision du client.
