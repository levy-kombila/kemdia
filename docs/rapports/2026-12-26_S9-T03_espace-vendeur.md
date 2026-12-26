# Rapport - S9-T03 (1re partie) : espace vendeur

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-26                      |
| **Sprint / tâches**                             | S9 - S9-T03, première partie    |
| **Version**                                     | v0.9.x ; contrat 2.17.0         |
| **Sections du cahier d'architecture modifiées** | §3.63 (nouvelle) - version 4.61 |

## 1. Résumé

Le vendeur voit en ouvrant son espace ce qu'il doit faire, ses ventes des 30 derniers jours et l'état de ses produits.

## 2. Fonctionnalités livrées

- **À faire** : commandes à accepter avec l'heure limite, produits à réapprovisionner, produits refusés, vérification.
- **Chiffres** : ventes et commandes sur 30 jours, comparées aux 30 jours d'avant ; produits en ligne ; abonnés.
- **Graphique** des ventes par jour : toucher un jour montre son montant.
- **Mes commandes** et **Mes produits** en tableaux ; nouvel onglet « À réapprovisionner ».

## 3. Décisions techniques

[ADR-0090](../architecture/adr/0090-tableau-de-bord-vendeur.md). Choix : un seul appel, graphique sans bibliothèque, seuil de stock à
3, montants avant commission (commissions en attente du client).

## 4. Sécurité

Relecture indépendante (agent séparé, avant la PR) : 0 critique, 0 haute, 3 moyennes, 2 faibles. Isolement entre boutiques vérifié.

| Problème relevé                                                                          | Correction                                           |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Moyenne : ventes décalées d'une heure si la base est réglée sur Libreville (poste local) | Calcul juste dans les deux cas ; testé dans les deux |
| Moyenne : montant effacé dès que le doigt se lève                                        | Il reste affiché                                     |
| Moyenne : tests manquants (acceptée puis annulée, minuit, deux boutiques)                | Ajoutés                                              |
| Faible : produit sans variante en vente compté d'un côté, pas de l'autre                 | Même règle partout                                   |
| Faible : prix « infini » pour un produit sans variante                                   | « - » affiché                                        |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **723** ✓, site **575** ✓, contrat **34** ✓. Intégration sur une base neuve : **300** ✓.
- Navigateur, téléphone et ordinateur : parcours vendeur et équipe ✓, accessibilité comprise. « Aperçu WhatsApp » échoue ici
  seulement (il attend l'adresse de test de la CI).
- `pnpm audit --audit-level high --prod` et Gitleaks v8.30.1 : ✓.

## 6. Captures d'écran

![Espace vendeur, ventes d'exemple](captures/S9-T03_espace-vendeur.png)

## 7. Limites connues / dette technique

- Ventes fermées : les chiffres restent à zéro jusqu'à l'ouverture.
- Pas encore de versements ni de recherche dans les listes.

## 8. Prochaines étapes

- S9-T03, deuxième partie : espace de l'équipe.
