# ADR-0086 - Tiret simple au lieu du tiret cadratin

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Tâche** : S9-T24 (demande du propriétaire)

## Contexte

Le code et les textes du site utilisaient le tiret cadratin. Il n'est pas sur le clavier, donc difficile à taper et à chercher.
Le propriétaire préfère le tiret de la touche 6.

## Décision

1. Tiret simple « - » partout dans le code, les réglages de la CI et du serveur, et les textes du site.
2. Les quartiers changent aussi : « Owendo - Port ». Une migration corrige les boutiques déjà enregistrées.
3. L'ancienne écriture reste acceptée (`neighborhoodName`) : page restée ouverte, ville gardée par le navigateur, lien partagé.
4. Les nouveaux documents utilisent aussi le tiret simple.

## Conséquences

- Contrat 2.16.2 ; une migration de deux lignes ; aucune variable.
- Pas touchés : les migrations déjà passées (Prisma refuse qu'elles changent), les `.env.example` (accord demandé d'abord), les
  documents déjà écrits, et l'adresse des commandes déjà passées.

## Alternatives écartées

- **Changer seulement les textes visibles** : les deux tirets se mélangeraient dans le code.
- **Refuser l'ancienne écriture** : une commande envoyée depuis une page déjà ouverte échouerait.
