# Rapport - S9-T29 : une seule adresse, www.kemdia.com

|                                                 |                                       |
| ----------------------------------------------- | ------------------------------------- |
| **Date**                                        | 2026-12-27                            |
| **Sprint / tâches**                             | S9 - S9-T29                           |
| **Version**                                     | v0.9.x ; contrat inchangé, aucun code |
| **Sections du cahier d'architecture modifiées** | §3.67 - version 4.65                  |

## 1. Résumé

Les réglages Render du site sont relus et corrects. Le site n'a plus qu'une adresse, et le guide de production dit la même chose.

## 2. Fonctionnalités livrées

- Relu dans Render : `APP_ENV=production`, `SALES_OPEN=false`, `CATALOG_TIMEOUT_MS=15000`, `SITE_URL` et `PUBLIC_SITE_URL` =
  `https://www.kemdia.com`. Rien à changer.
- Fait par le propriétaire : `DEMO_URL` changée dans GitHub, adresse `onrender.com` du site désactivée.
- Guide [production-render.md](../guides/production-render.md) corrigé : adresse avec `www`, étape 5, offre de Render.

## 3. Décisions techniques

[ADR-0094](../architecture/adr/0094-adresse-unique-www.md).

## 4. Sécurité

Relecture indépendante (agent séparé, avant la PR) : aucun problème bloquant, aucun secret publié.

| Problème relevé                                                                                   | Correction                                                   |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Mineur : retour de secours incomplet si le domaine tombe en panne                                 | Variables à changer ajoutées dans l'ADR                      |
| Mineur : adresse de repli sans `www` dans la construction de l'image du site                      | Accepté : utilisée seulement si `SITE_URL` manque sur Render |
| Mineur : le guide du futur serveur écrit encore `kemdia.com`                                      | Signalé dans l'ADR                                           |
| Mineur : la ligne « Hébergement payant, nom de domaine » du planning reste « décision du client » | Laissée : l'offre payante du site reste à décider            |

## 5. Qualité

Site en ligne, le 2026-12-27 :

- `/api/health` : `production`, catalogue lu dans l'API, version de la PR 168.
- `robots.txt` : Google autorisé. Plan du site : 133 adresses, toutes en `www.kemdia.com`.
- `kemdia-1.onrender.com` : ne répond plus.

Format, lint, typecheck, build, tests unitaires, tests d'intégration sur une base PostgreSQL neuve, `pnpm audit` et Gitleaks : ✓.

## 6. Captures d'écran

Aucune : rien ne change à l'écran.

## 7. Limites connues / dette technique

- `DEMO_URL` n'est pas lisible d'ici : le prochain déploiement la vérifiera.
- Non vérifié : le parcours vendeur complet en ligne (étape 7 du guide), qui créerait de vraies données.
- L'offre payante du site (7 $ par mois) : décision du propriétaire.

## 8. Prochaines étapes

- E-mails du domaine (`no-reply@` et `support@kemdia.com`) et envoi réel de l'e-mail hebdomadaire (S9-T17).
