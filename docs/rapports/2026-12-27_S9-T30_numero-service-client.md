# Rapport - S9-T30 : numéro du service client

|                                                 |                           |
| ----------------------------------------------- | ------------------------- |
| **Date**                                        | 2026-12-27                |
| **Sprint / tâches**                             | S9 - S9-T30               |
| **Version**                                     | v0.9.x ; contrat inchangé |
| **Sections du cahier d'architecture modifiées** | §3.68 - version 4.66      |

## 1. Résumé

Le site affiche le nouveau numéro du service client : +241 60 07 63 77.

## 2. Fonctionnalités livrées

Numéro remplacé dans le pied de page (lien d'appel compris), le contact, le centre d'aide, les mentions légales et les données lues par
Google.

## 3. Décisions techniques

[ADR-0095](../architecture/adr/0095-numero-service-client.md).

## 4. Sécurité

Relecture indépendante (agent séparé, avant la PR) : aucun secret ; lien d'appel et données pour Google corrects.

| Problème relevé                                                 | Correction         |
| --------------------------------------------------------------- | ------------------ |
| Ancien numéro visible dans trois captures de rapports           | Masqué             |
| Mineur : formulation de l'ADR trop précise pour un dépôt public | Texte rendu neutre |

## 5. Qualité

- Site construit et lancé : le nouveau numéro est présent, l'ancien absent, sur l'accueil, le contact, le centre d'aide et les mentions
  légales.
- Format, lint, typecheck, build, tests unitaires, tests d'intégration sur une base PostgreSQL neuve, `pnpm audit` et Gitleaks : ✓.

## 6. Captures d'écran

Aucune : seul le numéro change.

## 7. Limites connues / dette technique

- Google affichera le nouveau numéro après sa prochaine visite.
- Constaté dans Brevo et Render : domaine authentifié, expéditeur `no-reply@kemdia.com`. Boîte `support@kemdia.com` non vérifiée :
  l'espace client LWS est bloqué par un contrôle de sécurité.

## 8. Prochaines étapes

- Boîte `support@kemdia.com` chez LWS, puis essai réel de l'e-mail hebdomadaire (S9-T17).
