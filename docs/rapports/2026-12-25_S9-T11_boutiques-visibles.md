# Rapport — S9-T11 : boutiques visibles et partageables

|                                                 |                                        |
| ----------------------------------------------- | -------------------------------------- |
| **Date**                                        | 2026-12-25                             |
| **Sprint / tâches**                             | S9 — S9-T11 (demande de l'utilisateur) |
| **Version**                                     | v0.9.x ; contrat 2.11.0 (inchangé)     |
| **Sections du cahier d'architecture modifiées** | §3.47 (nouvelle) — version 4.44        |

## 1. Résumé

L'annuaire des boutiques existait sans lien pour y aller. Il est maintenant dans le menu et sur l'accueil, et chaque
vendeur a un lien, un partage WhatsApp et un QR code pour amener ses clients dans sa boutique.

## 2. Fonctionnalités livrées

| Élément           | Ce qui change                                                          | Où                                       |
| ----------------- | ---------------------------------------------------------------------- | ---------------------------------------- |
| Menu, bas de page | « Boutiques », sur ordinateur et téléphone                             | `CategoryNav.tsx`, `Footer.tsx`          |
| Accueil           | « Nos boutiques » : celles qui ont un produit en vente                 | `HomeSections.tsx`                       |
| Page boutique     | Partager sur WhatsApp, copier le lien                                  | `app/boutique/[slug]/page.tsx`           |
| Espace vendeur    | « Faites connaître votre boutique » : adresse, partage, QR code        | `ShopPromotion.tsx`                      |
| Aperçu des liens  | Image propre à chaque boutique ; photos des vendeurs, produits compris | `opengraph-image.tsx`, `lib/og-image.ts` |
| Google            | Pages des boutiques dans le plan du site                               | `app/sitemap.ts`                         |

## 3. Décisions techniques

[ADR-0073](../architecture/adr/0073-boutiques-visibles.md). Deux défauts déjà en ligne trouvés et corrigés : l'aperçu
WhatsApp d'un vrai produit n'avait pas la photo du vendeur, ni la police de Kemdia.

## 4. Sécurité

Aucune donnée nouvelle n'est publique. Le téléphone du vendeur n'est jamais montré. QR code dessiné par le serveur, sans
rien de saisi par le vendeur dans le fichier.

### Deux relectures indépendantes (agents séparés, avant la PR) : 0 critique, 0 haute, 5 moyennes, 8 mineures

| Problème relevé                                                        | Correction                                                     |
| ---------------------------------------------------------------------- | -------------------------------------------------------------- |
| Moyenne : le lien partagé d'une boutique perdait son image             | Image propre à chaque boutique                                 |
| Moyenne : « Toutes les boutiques » limité à la ville choisie           | Liens vers toutes les villes                                   |
| Moyenne : une panne des boutiques cassait l'accueil et le plan du site | Section cachée, plan du site gardé ; test                      |
| Moyenne : aperçu recalculé à chaque demande, lourd pour 512 Mo         | Gardé 5 minutes, un seul à la fois, page inconnue : 404 ; test |
| Moyenne : au-delà de 24 boutiques, certaines jamais sur l'accueil      | Non corrigée : 2 boutiques aujourd'hui, écrite dans l'ADR      |
| Mineure : hauteur réservée trop petite sur téléphone                   | 3 boutiques sur téléphone, hauteur ajustée                     |
| Mineure : préchargements inutiles                                      | Retirés                                                        |
| Mineure : QR code peu adapté à l'impression                            | Marge de la norme, bouton « Télécharger »                      |
| Mineure : menu du téléphone resté ouvert sur `/boutiques`              | Se ferme                                                       |
| Mineure : commentaire déplacé, tests manquants                         | Corrigé, tests ajoutés                                         |
| Mineure : grande photo chargée pour une vignette                       | Petite taille demandée                                         |
| Mineure : panne de la liste des produits, aperçu perdu                 | Aperçu sans photo                                              |
| Mineure : un nom « promo.com » serait cliquable dans WhatsApp          | Non corrigée : l'équipe valide chaque nom de boutique          |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **684** ✓, site **543** ✓, contrat **34** ✓.
- Intégration sur une base PostgreSQL 16 neuve : **268** ✓. La CI rejoue tout sur PostgreSQL 18.
- Essai réel dans un navigateur : menu, accueil, boutique, espace vendeur, téléphone ; QR code relu par un lecteur ;
  aperçus d'un produit et de deux boutiques, avec le site construit pour la production.
- `pnpm audit --audit-level high --prod` : 0 haute ou critique ; Gitleaks v8.30.1 ✓.

## 6. Captures d'écran

![Accueil](captures/S9-T11_accueil.png)
![Espace vendeur](captures/S9-T11_vendeur.png)
![Aperçus des liens](captures/S9-T11_apercus.png)

## 7. Limites connues / dette technique

- Une boutique n'a encore ni logo ni photo de couverture.
- WhatsApp et Facebook gardent les anciens aperçus quelques jours pour les liens déjà partagés.

## 8. Prochaines étapes

- S9-T08 : `next` en 16.4.5 ou plus.
- Logo et couverture des boutiques, avec validation par l'équipe.
