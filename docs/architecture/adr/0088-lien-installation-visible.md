# ADR-0088 - Lien d'installation dans le menu et le compte

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Tâche** : S9-T25 (question du propriétaire : « comment faire pour installer l'application ? »)

## Contexte

Le site s'installe depuis S9-T18, mais le lien était seulement tout en bas de la page. Le propriétaire lui-même ne l'a pas trouvé.

## Décision

Même lien à deux endroits de plus : en haut du « Menu » du téléphone, et dans la page « Compte », sans être connecté. Il reste
caché dans l'application déjà installée.

## Conséquences

- Contrat, base et variables inchangés. Aucun nouveau script : le composant était déjà chargé.

## Alternatives écartées

- **Bandeau ou fenêtre à l'ouverture du site** : gêne chaque visiteur et cache les produits sur un petit écran.
- **Icône dans l'en-tête** : il porte déjà quatre icônes sur téléphone.
