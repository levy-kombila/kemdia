# ADR-0073 — Boutiques visibles et partageables

- **Statut** : Accepté
- **Date** : 2026-12-25
- **Tâche** : S9-T11 (demande de l'utilisateur)

## Contexte

L'annuaire des boutiques et la page de chaque boutique existent depuis S7.5-T07, mais aucun menu n'y menait. Un vendeur
n'avait rien pour envoyer ses clients vers sa boutique. En partageant un vrai produit, l'aperçu WhatsApp n'avait ni la
photo du vendeur, ni la police de Kemdia.

## Décision

1. « Boutiques » en premier dans le menu, dans le tiroir du téléphone et en bas de page ; ces liens montrent toutes les
   villes.
2. Accueil : « Nos boutiques », 6 au plus (3 sur téléphone), seulement celles qui ont un produit en vente. Une panne de
   cette lecture cache la section, sans casser l'accueil.
3. Page de la boutique : partage WhatsApp et copie du lien, pour tout le monde. Toujours sans téléphone du vendeur.
4. Espace vendeur, « Ma boutique » : adresse, partage et QR code à télécharger, dessiné par le serveur.
5. Aperçu du lien d'une boutique : nom, ville, nombre de produits, 4 photos. Les photos des vendeurs sont lues dans
   l'API, pour les produits aussi. Police copiée dans `public/fonts` ; le paquet `@fontsource/archivo` est retiré.
6. Boutiques avec produit dans le plan du site.

## Conséquences

- API, base, contrat (2.11.0) et réglages Render inchangés.
- Au-delà de 24 boutiques, l'accueil ne regarde que les premières (officielle, puis ordre alphabétique) : prévoir alors
  un tri par activité dans l'API.

## Alternatives écartées

- **Logo et photo de couverture des boutiques** : demande une table et une modération d'images ; tâche suivante.
- **Service de QR code en ligne** : dépendance extérieure inutile.
