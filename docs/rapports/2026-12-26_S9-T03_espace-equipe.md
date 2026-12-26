# Rapport - S9-T03 (2e partie) : espace de l'équipe

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-26                      |
| **Sprint / tâches**                             | S9 - S9-T03, deuxième partie    |
| **Version**                                     | v0.9.x ; contrat 2.18.0         |
| **Sections du cahier d'architecture modifiées** | §3.64 (nouvelle) - version 4.62 |

## 1. Résumé

L'équipe a un menu rangé par thème, un accueil qui montre seulement ce qui attend une décision, et les ventes de tout Kemdia.

## 2. Fonctionnalités livrées

- **Menu** : Catalogue, Vendeurs, Clients, Finance, Administration. Sur téléphone, il s'ouvre d'un toucher.
- **Accueil** : « À faire », puis les ventes des 30 derniers jours avec leur graphique (finance et administrateurs).
- **Boutiques** et **Modération** en tableaux.

## 3. Décisions techniques

[ADR-0091](../architecture/adr/0091-espace-equipe.md). Choix : ventes réservées à la finance, livraison comprise ; files vides cachées.

## 4. Sécurité

Relecture indépendante (agent séparé, avant la PR) : aucune faille. 1 haute (test), 1 moyenne, 6 faibles.

| Problème relevé                                                              | Correction                                  |
| ---------------------------------------------------------------------------- | ------------------------------------------- |
| Haute : le test sur téléphone ne savait pas ouvrir le nouveau menu           | Test adapté, accessibilité du menu vérifiée |
| Moyenne : menu inutilisable sans JavaScript ou sur un réseau lent            | Menu natif du navigateur                    |
| Faible : « rien à décider » affiché à un membre qui n'a aucune file          | Bloc caché                                  |
| Faible : fortes remises présentées comme une file à vider                    | Lien à part                                 |
| Faible : texte « montant payé » faux pour un paiement à la livraison         | Texte corrigé                               |
| Faible : lecture de toutes les commandes                                     | Accepté au volume actuel, noté dans l'ADR   |
| Faible : ligne de tableau colorée au survol, seule la première case s'ouvre  | Accepté : aide à suivre la ligne            |
| Faible : ADR absent ; tests par rôle et sans double authentification absents | Écrit ; tests ajoutés                       |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **723** ✓, site **577** ✓, contrat **34** ✓. Intégration sur une base neuve : **301** ✓.
- Navigateur : parcours équipe et vendeur, sécurité et accessibilité ✓.
- `pnpm audit --audit-level high --prod` et Gitleaks v8.30.1 : ✓.

## 6. Captures d'écran

![Espace de l'équipe](captures/S9-T03_espace-equipe.png)

## 7. Limites connues / dette technique

- Les autres listes de l'équipe (fiches, avis, livraisons, factures…) gardent leur ancienne forme.
- Pas encore de recherche dans les listes.

## 8. Prochaines étapes

- S9-T26 : tester à part Prisma 8, Helmet 9, NestJS 12.7 et Next 16.5.
- Relire les variables Render et finir `docs/guides/production-render.md`.
