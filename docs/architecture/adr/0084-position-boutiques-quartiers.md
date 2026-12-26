# ADR-0084 — Lieu exact des boutiques, quartiers officiels et position du client

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Tâche** : S9-T21 (demande du propriétaire)

## Contexte

Une boutique n'avait qu'une ville et un quartier : impossible de la trouver sur place. La liste des quartiers était courte
(22 pour Libreville). Au Gabon, on se repère avec un point connu plutôt qu'avec une rue et un numéro.

## Décision

1. **Boutique : un point de repère et une position GPS, facultatifs et publics.** Le vendeur touche « Je suis à la boutique :
   prendre ma position » ou colle des coordonnées. L'écran prévient avant : ne rien mettre si l'on vend depuis chez soi.
2. **La position du client ne quitte pas son appareil.** Elle est demandée après un clic, avec l'accord du navigateur, puis sert à
   trouver sa ville ou à trier les boutiques de la page par distance. Rien n'est envoyé ni enregistré.
3. **Position trop vague refusée** : plus de 1 km d'erreur pour une distance, plus de 20 km pour une ville.
4. **Quartiers** : liste des arrondissements de la loi du 27 juin 2025 (Journal officiel n° 72 Ter). Akanda, Owendo et Ntoum sont
   dans la ville « Libreville », comme pour la livraison (« Owendo — … »). Aucun ancien nom n'est retiré : des adresses
   enregistrées les utilisent.
5. **« Voir sur la carte » est un simple lien** vers Google Maps : aucune carte ni aucun script d'un tiers dans nos pages.

## Conséquences

- Contrat 2.16.0 ; une migration (trois colonnes vides sur `vendors.shops` et `catalog.sellers`) ; aucune variable.
- L'API se déploie avant le site, comme d'habitude ; ne pas revenir en arrière sur l'API seule.
- La fenêtre de choix de la ville se télécharge à la première ouverture, plus sur chaque page.
- Le journal d'audit note qu'une position a changé, jamais laquelle.

## Alternatives écartées

- **Trouver le quartier par GPS** : il faut la position de chaque quartier. Aucune source fiable n'était joignable.
- **Carte intégrée** : script d'un tiers, page plus lourde, service payant au-delà d'un seuil.
- **Trier toutes les boutiques côté serveur** : il faudrait envoyer la position du client. À revoir au-delà de 24 boutiques.
