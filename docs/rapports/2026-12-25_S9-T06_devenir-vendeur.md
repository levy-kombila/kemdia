# Rapport — S9-T06 : « Devenir vendeur » sur tous les écrans

|                                                 |                                  |
| ----------------------------------------------- | -------------------------------- |
| **Date**                                        | 2026-12-25                       |
| **Sprint / tâches**                             | S9 — S9-T06 (remarque du client) |
| **Version**                                     | v0.9.x ; contrat 2.10.0 inchangé |
| **Sections du cahier d'architecture modifiées** | §3.43 (nouvelle) — version 4.40  |

## 1. Résumé

« Devenir vendeur » semblait avoir disparu : il n'était visible que sur les grands écrans. Il est maintenant visible
partout.

## 2. Fonctionnalités livrées

| Élément         | Ce qui change                                             | Où                                |
| --------------- | --------------------------------------------------------- | --------------------------------- |
| Accueil         | Bandeau vert sous la bannière, en dessous de 1280 px      | `VendorBanner.tsx`                |
| Menu du compte  | « Devenir vendeur » pour un client sans boutique active   | `AccountMenu.tsx`                 |
| Page Mon compte | Bouton pour un client, lien pour un visiteur non connecté | `RoleList.tsx`, `compte/page.tsx` |

## 3. Décisions techniques

[ADR-0069](../architecture/adr/0069-devenir-vendeur-tous-ecrans.md). Options recommandées retenues sans t'être reposées.

## 4. Sécurité

### Relecture indépendante (agent séparé, avant la PR) : 0 critique, 0 haute, 0 moyenne, 4 mineurs

| Problème relevé                                                               | Correction                                        |
| ----------------------------------------------------------------------------- | ------------------------------------------------- |
| Mineur : « sans boutique » inexact (demande en attente ou boutique suspendue) | Documents précisés, cas noté au §7                |
| Mineur : la diapositive de la vitrine n'était pas citée                       | Documents et commentaire précisés                 |
| Mineur : lien du bandeau pour un vendeur et pour l'équipe non décrit          | Ajouté à l'ADR et au cahier                       |
| Mineur : équipe seule non testée, pas de bout en bout sur téléphone           | Tests unitaires ajoutés ; bout en bout noté au §7 |

Sans problème selon la relecture : aucune fuite de rôle, `/vendeur` protégé côté serveur, contraste et noms des liens
conformes, pas de doublon à 1280 px.

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **678** ✓, site **513** ✓, contrat **34** ✓.
- Intégration sur une base PostgreSQL 16 neuve : **264** ✓ (la CI rejoue sur PostgreSQL 18).
- Essai réel sur 390, 1200 et 1400 px : un seul bouton visible à chaque taille, aucune erreur dans le navigateur.
- `pnpm audit --audit-level high --prod` : 0 haute ou critique (9 moyennes) ; Gitleaks v8.30.1 ✓.

## 6. Captures d'écran

![Accueil, téléphone](captures/S9-T06_accueil-mobile.png)
![Accueil, petit ordinateur](captures/S9-T06_accueil-ordinateur.png)

## 7. Limites connues / dette technique

- Un compte dont la demande est en attente, refusée ou suspendue voit aussi « Devenir vendeur » : la page `/vendeur` lui montre l'état réel.
- Pas de test de bout en bout du bandeau sur téléphone (tests unitaires et essai réel).

## 8. Prochaines étapes

- Passer en production : [guide](../guides/production-render.md).
- Mettre `next` à jour en 16.4.5 ou plus (failles moyennes).
