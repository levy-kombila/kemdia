# Rapport — S9-T05 : production en vitrine

|                                                 |                                       |
| ----------------------------------------------- | ------------------------------------- |
| **Date**                                        | 2026-12-24                            |
| **Sprint / tâches**                             | S9 — S9-T05 (demande du propriétaire) |
| **Version**                                     | v0.9.x ; contrat 2.9.0 → **2.10.0**   |
| **Sections du cahier d'architecture modifiées** | §3.42 (nouvelle) — version 4.39       |

## 1. Résumé

Kemdia peut passer en vraie production sur Render : les visiteurs voient les produits des vendeurs, la commande et la
livraison sont grisées « Bientôt disponible ». L'API refuse elle-même toute commande. Ouvrir les ventes plus tard se
fera avec un réglage.

## 2. Fonctionnalités livrées

| Élément | Ce qui change                                                                                                                                                               | Où                                 |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Réglage | `SALES_OPEN` (API et site) : fermées par défaut en production                                                                                                               | `env.ts`, `lib/sales.ts`           |
| API     | Devis et commande refusés (403 `VENTES_FERMEES`) ; `/api/health/live` sans base                                                                                             | modules `orders`, `health`         |
| Site    | Boutons grisés, panier et tunnel remplacés par un avis ; plus de promesse de livraison ou de paiement (bandeau, accueil, pied de page, fiches, aperçus WhatsApp, `/vendre`) | `apps/web/src`                     |
| Accueil | Catalogue vide : « Les premiers produits arrivent », pas de rangée vide ni de « dès 0 FCFA »                                                                                | `HomeSections.tsx`, `Hero.tsx`     |
| Google  | Adresse canonique de l'accueil ; `robots.txt` et plan du site actifs dès `APP_ENV=production`                                                                               | `app/page.tsx`                     |
| Base    | Migrations et 112 rayons avant chaque déploiement, sans produit de démonstration                                                                                            | `prepare-production.ts`            |
| Coût    | Tâches des commandes chaque heure en vitrine : la base gratuite peut dormir                                                                                                 | `order-jobs.ts`                    |
| CI      | La vérification après déploiement accepte la production ; ventes ouvertes pour ZAP                                                                                          | `ci.yml`, `pile-serveur`           |
| Guide   | Mise en production pas à pas, avec retour arrière                                                                                                                           | `docs/guides/production-render.md` |

## 3. Décisions techniques

Choix du 2026-12-24 : options recommandées retenues sans t'être reposées.

- même hébergement Render, **base Neon neuve** ;
- ventes **fermées par défaut** en production ;
- vérification d'identité des vendeurs coupée pendant la vitrine ;
- faux numéro `+241 00 00 00 00` remplacé par celui donné par le propriétaire ; horaires « 7j/7 » et mention WhatsApp
  retirés, faute de confirmation.

Décision complète : [ADR-0068](../architecture/adr/0068-vitrine-production-render.md).

## 4. Sécurité

### Relecture indépendante (agent séparé, avant la PR) : 0 critique, 2 hautes, 3 moyennes, 3 basses, 4 infos

| Problème relevé                                                                                                                    | Correction                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Haute : une erreur d'ordre dans Render pouvait mettre les 50 produits fictifs et `DEMO10` en production                            | Guide réordonné ; `prepare-production.js` **refuse** en production une base qui contient des données de démonstration |
| Haute : e-mails en panne, donc ni administrateur ni vendeur ne pourrait s'inscrire                                                 | Étape 0 bloquante dans le guide (la panne elle-même est à régler dans Brevo ou Render)                                |
| Moyenne : retour arrière sans le site (produits fictifs visibles par Google)                                                       | Les deux services sont décrits, dans l'ordre                                                                          |
| Moyenne : promesses restantes sur les pages de connexion et d'inscription                                                          | Texte de vitrine                                                                                                      |
| Moyenne : `/vendre` annonçait une vérification d'identité impossible                                                               | Étapes de vitrine ; « WhatsApp, téléphone » retiré                                                                    |
| Basse : limite de 1 Go de la base, qui contient les photos                                                                         | Ajoutée au guide                                                                                                      |
| Basse : textes secondaires, total d'un ancien panier                                                                               | Corrigés                                                                                                              |
| Basse : guide de la démo sans lien vers la production                                                                              | Lien ajouté                                                                                                           |
| Info : compteurs de débit en mémoire au réveil de la base ; hôte de la base dans les journaux de Prisma ; staging fermé sur le VPS | Acceptés                                                                                                              |

Sans problème selon la relecture : aucun autre chemin ne crée une commande ni ne réserve du stock ; valeur par défaut
sûre ; `/api/health/live` sans donnée sensible ; aucun effacement ; CI non assouplie ; pas d'erreur d'hydratation.

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **678** ✓, site **509** ✓, contrat **34** ✓.
- Intégration sur une base PostgreSQL neuve : **264** ✓ (PostgreSQL 16, migrations appliquées avec `psql` ; la CI rejoue
  sur PostgreSQL 18 avec Prisma).
- Essai réel en mode production, base vide puis remplie : 13 pages vérifiées, aucune erreur dans le navigateur.
- `pnpm audit --audit-level high --prod` : 0 haute ou critique (9 moyennes) ; Gitleaks v8.30.1 ✓.
- Complément après la fusion de la PR #134 : numéro du service client et guide Brevo, dans une PR à part.
- Pas de test de bout en bout du mode vitrine dans la CI : tests unitaires et essai réel seulement.

## 6. Captures d'écran

Mode production, ventes fermées (produit de démonstration, base de test) :

![Fiche produit, ordinateur](captures/S9-T05_produit-desktop.png)
![Fiche produit, téléphone](captures/S9-T05_produit-mobile.png)
![Accueil sans produit](captures/S9-T05_accueil-vide.png)

## 7. Limites connues / dette technique

- Base gratuite : quota mensuel et 6 heures d'historique (voir le guide).
- La commande `prepare-production.js` n'a été essayée ici que pour les rayons ; les migrations Prisma passent par la CI.
- En attente du client : règles et tarifs de livraison, commissions, CGV, mentions légales, adresse
  `support@kemdia.com` (vérifier qu'elle existe).

## 8. Prochaines étapes

1. Fusionner, attendre le déploiement vert, puis suivre [le guide](../guides/production-render.md).
2. Passer aussi le site à l'offre payante de Render.
3. Outils de développement (PR Dependabot #131), puis `next` 16.4.5.
