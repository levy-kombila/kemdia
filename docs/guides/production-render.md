# Guide — Mise en production en vitrine (Render + Neon)

But : passer kemdia.com de la **démo** à la **vraie production**, en vitrine (S9-T05,
[ADR-0068](../architecture/adr/0068-vitrine-production-render.md)). Les visiteurs voient les vrais produits des vendeurs ;
commande, paiement et livraison sont grisés « Bientôt disponible ».

Durée : environ 30 minutes. À faire **après** la fusion de la PR S9-T05 et un « Déploiement DÉMO (Render) » vert.
Les clés et mots de passe restent dans Render et ton gestionnaire de mots de passe : jamais dans Git ni un message.

## 0. D'abord : les e-mails doivent marcher

**Ne commence pas avant.** Le compte administrateur et l'inscription de chaque vendeur ont besoin du code reçu par e-mail.

1. Sur le site actuel, inscris-toi avec une adresse neuve. Le code arrive (regarde les indésirables) ? Passe à l'étape 1.
2. Sinon : Render → `kemdia-api` → **Logs**, cherche `Brevo : réponse HTTP` et suis [emails.md](emails.md), étape E.
   Pour 401, l'adresse de Render est sans doute bloquée (vu le 2026-12-24) : Render → `kemdia-api` → **Connect → Outbound**,
   copie **toutes** les plages d'adresses, puis Brevo → **Sécurité → IP autorisées** : ajoute-les. N'autoriser qu'une seule
   adresse ne suffit pas, Render en change.

« Mot de passe oublié » n'envoie rien à une adresse **sans compte** : c'est voulu.

## 1. Créer la base de production (Neon)

Une base **neuve** : celle de la démo contient 50 produits fictifs et des comptes d'essai.

1. Neon → **New project** : `kemdia-production`, PostgreSQL **18**, région **Frankfurt**.
2. **Connect** : désactive _Connection pooling_, copie l'adresse, retire `&channel_binding=require` à la fin.
3. Dans les réglages du calcul (_Compute_), mets la taille maximale à **0,25 CU** : le quota gratuit (100 CU-heures par
   mois) dure alors 400 heures d'activité.

Garde le projet de démo quelques semaines : c'est le retour arrière.

## 2. Préparer la clé de la double authentification

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Range la valeur dans ton gestionnaire de mots de passe. **Perdue, l'équipe ne peut plus se connecter.**

## 3. Service de l'API (`kemdia-api`)

> **L'ordre compte.** Tant que la commande est `start-demo.js`, brancher la base neuve y mettrait les 50 produits fictifs.
> Donc : réglages d'abord, puis **toutes les variables en un seul enregistrement**.

**D'abord — Settings** :

| Réglage            | Valeur                                     | Pourquoi                                                                  |
| ------------------ | ------------------------------------------ | ------------------------------------------------------------------------- |
| Pre-Deploy Command | `node dist/database/prepare-production.js` | Crée les tables et les 112 rayons avant chaque version (offre payante)    |
| Docker Command     | `node dist/main.js`                        | Remplace `start-demo.js`, refusé en production                            |
| Health Check Path  | `/api/health/live`                         | N'interroge pas la base : sinon Neon ne dort jamais et son quota s'épuise |

Le déploiement qui suit échoue exprès (`Préparation refusée : APP_ENV…`) : l'ancienne version reste en ligne.

**Ensuite — Environment** : note d'abord les anciennes valeurs de `APP_ENV` et `DATABASE_URL`, puis :

| Variable                                               | Valeur                    | Effet                                                                  |
| ------------------------------------------------------ | ------------------------- | ---------------------------------------------------------------------- |
| `APP_ENV`                                              | `production`              | Fin de la démo : ni produits fictifs, ni paiement simulé               |
| `SALES_OPEN`                                           | `false`                   | Vitrine : l'API refuse toute commande                                  |
| `DATABASE_URL`                                         | l'adresse de l'étape 1    | **Secret** — base neuve                                                |
| `TOTP_ENCRYPTION_KEY`                                  | la clé de l'étape 2       | **Secret** — obligatoire pour ouvrir l'espace de l'équipe              |
| `PUBLIC_SITE_URL`                                      | `https://kemdia.com`      | Liens dans les e-mails                                                 |
| `API_INTERNAL_KEY`, `EMAIL_*`, `BREVO_API_KEY`, `PORT` | **ne pas changer**        |                                                                        |
| `KYC_ENCRYPTION_KEY`                                   | **à retirer** si présente | Pas de pièce d'identité tant qu'il n'y a ni vente ni sauvegarde solide |

**Save, rebuild, and deploy** une seule fois. Dans les journaux : « Rayons du catalogue à jour : 112 catégories, aucun
produit », puis « API Kemdia … (production) ». Si tu lis « cette base contient les données de DÉMONSTRATION »,
`DATABASE_URL` est encore celle de la démo.

## 4. Service du site (`kemdia-1`)

| Variable             | Valeur               | Effet                                                               |
| -------------------- | -------------------- | ------------------------------------------------------------------- |
| `APP_ENV`            | `production`         | Retire le bandeau de démo ; **autorise Google** (`robots.txt`)      |
| `SALES_OPEN`         | `false`              | Commande et livraison grisées                                       |
| `SITE_URL`           | `https://kemdia.com` | Adresse unique pour Google, le plan du site et les aperçus WhatsApp |
| `CATALOG_TIMEOUT_MS` | `15000`              | L'API ne dort plus ; laisse le temps à la base de se réveiller      |

Ne change ni `API_URL`, ni `API_INTERNAL_KEY`, ni `CLIENT_IP_HEADER`.

> Le site est encore sur l'offre gratuite : après 15 min sans visite il s'endort, et le visiteur suivant attend environ
> une minute. C'est la première chose que verrait un investisseur : passer **aussi** ce service à l'offre payante.

## 5. Une seule adresse : kemdia.com

1. GitHub → **Settings → Secrets and variables → Actions → Variables** : `DEMO_URL` = `https://kemdia.com` (la CI vérifie
   le site à cette adresse après chaque fusion).
2. Render → site → **Settings → Custom Domains** : désactive l'adresse `onrender.com`. **Seulement pour le site** : l'API
   n'a pas d'autre adresse.

## 6. Créer l'administrateur

La base est neuve : inscris-toi sur kemdia.com (code reçu par e-mail), puis suis l'étape 8 de
[demo-gratuite.md](demo-gratuite.md) avec l'adresse Neon de **production**. Reconnecte-toi, ouvre `/equipe` et active la
double authentification.

## 7. Vérifier

- `https://kemdia.com/api/health` : `"environment":"production"`.
- `https://kemdia.com/robots.txt` : `Allow: /` et `Sitemap: https://kemdia.com/sitemap.xml`.
- Un vendeur ouvre sa boutique, ajoute un produit ; tu le valides dans `/equipe` : il apparaît sur le site.
- La fiche du produit affiche un bouton gris « Bientôt disponible ».

## 8. Google

**D'abord, une seule adresse.** Ouvre `https://kemdia.com` et regarde la barre d'adresse. Le 2026-12-25, Render envoyait
vers `https://www.kemdia.com`. `SITE_URL` doit être **exactement** l'adresse qui reste affichée, sinon le plan du site
donne à Google des pages qui redirigent. Le plus simple : Render → `kemdia-1` → **Environment** →
`SITE_URL` = `https://www.kemdia.com`. Pour garder l'adresse sans `www`, il faudrait retirer puis rajouter le domaine
dans Render en commençant par `kemdia.com` (site coupé quelques minutes).

Propriété à choisir dans Search Console : **Domaine** (`kemdia.com`), vérifiée par un enregistrement TXT chez LWS. Elle
couvre les deux adresses.

Search Console → **Sitemaps** : envoie l'adresse de `SITE_URL` suivie de `/sitemap.xml`. Puis **Inspection de l'URL** →
`https://kemdia.com/` → **Demander une indexation**. Compter de quelques jours à quelques semaines.

## Revenir en arrière

Sur l'**API**, dans cet ordre (sinon les produits fictifs iraient dans la base de production) :

1. variables, en un seul enregistrement : ancienne `DATABASE_URL`, `APP_ENV=demo`, `SALES_OPEN` retirée ;
2. seulement après : Pre-Deploy Command vidée, Docker Command `node dist/database/start-demo.js`.

Sur le **site** : `APP_ENV=demo` (sinon Google verrait les produits fictifs), `SALES_OPEN` retirée,
`CATALOG_TIMEOUT_MS=90000`. Si l'adresse `onrender.com` est désactivée, laisse `DEMO_URL` sur kemdia.com.

## Limites à connaître

- **Quota Neon** : 100 CU-heures et 5 Go de trafic par mois ; dépassé, la base s'arrête jusqu'au mois suivant. Regarde
  l'onglet _Usage_ chaque semaine ; l'offre payante Neon se facture à l'usage.
- **Photos** : elles sont rangées dans la base, limitée à **1 Go** en gratuit. Au-delà, plus aucun ajout n'est possible.
- **Sauvegardes** : l'offre gratuite ne garde que 6 heures d'historique. Une fois par semaine :
  `pg_dump` de la base, gardé hors de ton PC de travail et jamais dans Git (il contient les données des vendeurs).
- **Surveillance** : sonder `https://kemdia.com/api/health`, pas `?complet=1` (il réveille la base).

## Ouvrir les ventes plus tard

Quand la livraison, le paiement, les CGV et les commissions seront décidés : `SALES_OPEN=true` sur **l'API puis le site**.
Rien à recoder. Penser alors à une base payante avec sauvegardes, et à la vérification des vendeurs (`KYC_ENCRYPTION_KEY`).
