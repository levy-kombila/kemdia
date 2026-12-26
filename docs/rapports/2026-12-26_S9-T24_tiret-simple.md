# Rapport - S9-T24 : tiret simple au lieu du tiret cadratin

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-26                      |
| **Sprint / tâches**                             | S9 - S9-T24                     |
| **Version**                                     | v0.9.x ; contrat 2.16.2         |
| **Sections du cahier d'architecture modifiées** | §3.60 (nouvelle) - version 4.57 |

## 1. Résumé

Le tiret cadratin a disparu du code et des textes du site : le tiret simple le remplace partout.

## 2. Fonctionnalités livrées

- 168 fichiers corrigés : site, API, contrat, CI, scripts du serveur.
- Titres, e-mails, factures et quartiers : « Owendo - Port ».
- Mentions légales : une espace manquait entre l'e-mail et le téléphone.

## 3. Décisions techniques

[ADR-0086](../architecture/adr/0086-tiret-simple.md). Choix : l'ancienne écriture d'un quartier reste acceptée, et une migration
corrige les boutiques.

## 4. Sécurité

Relecture indépendante (agent séparé, avant la PR) : 0 critique, 0 haute, 1 moyenne, 1 faible.

| Problème relevé                                                                | Correction                                       |
| ------------------------------------------------------------------------------ | ------------------------------------------------ |
| Moyenne : commande refusée si la page a été ouverte avant le changement        | Ancienne écriture acceptée ; test                |
| Faible : boutique enregistrée pendant le déploiement, avec l'ancienne écriture | Quelques minutes de risque ; migration rejouable |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **721** ✓, site **573** ✓, contrat **34** ✓. Intégration sur une base neuve : **298** ✓.
- Migration essayée sur une ligne « Owendo » à l'ancienne écriture : corrigée.
- Parcours navigateur : lancés par la CI.
- `pnpm audit --audit-level high --prod` et Gitleaks v8.30.1 : ✓.
- Migration appliquée avec `psql` (moteur Prisma non téléchargeable ici) ; la CI la rejoue avec Prisma.

## 6. Captures d'écran

Aucune : seul un signe change.

## 7. Limites connues / dette technique

- Restent avec l'ancien tiret : les deux `.env.example`, les migrations passées et les documents déjà écrits.

## 8. Prochaines étapes

- S9-T23 : mises à jour Dependabot et panne du port 443 des contrôles ZAP.
