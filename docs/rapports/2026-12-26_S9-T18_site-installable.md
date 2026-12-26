# Rapport — S9-T18 : site installable sur le téléphone

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-26                      |
| **Sprint / tâches**                             | S9 — S9-T18                     |
| **Version**                                     | v0.9.x ; contrat inchangé       |
| **Sections du cahier d'architecture modifiées** | §3.55 (nouvelle) — version 4.52 |

## 1. Résumé

Un client peut poser l'icône Kemdia sur son écran d'accueil et ouvrir le site comme une application, gratuitement.

## 2. Fonctionnalités livrées

- Icône et nom Kemdia sur l'écran d'accueil ; ouverture sans barre d'adresse.
- Appui long sur l'icône (Android) : Boutiques, Promotions, Mes favoris.
- Lien « Installer l'application » dans le pied de page de toutes les pages.
- Centre d'aide : « Comment installer Kemdia sur mon téléphone ? », Android et iPhone.

## 3. Décisions techniques

[ADR-0081](../architecture/adr/0081-site-installable.md). Choix : pas de service worker, pas de fenêtre à l'arrivée, lien dans
le pied de page.

## 4. Sécurité

Textes fixes, aucune donnée personnelle dans la fiche, rien gardé dans le téléphone. Sessions, protection CSRF et CSP
inchangées. Relecture indépendante (agent séparé, avant la PR) : 0 critique, 0 haute, 0 moyenne, 3 faibles.

| Problème relevé                                                        | Correction                        |
| ---------------------------------------------------------------------- | --------------------------------- |
| Faible : bouton Partager parfois rangé dans le menu ⋯ (iPhone récents) | Précisé dans le centre d'aide     |
| Faible : clic sans effet si le navigateur refuse d'ouvrir sa fenêtre   | Les explications s'ouvrent ; test |
| Faible : ADR-0081 cité mais absent                                     | Écrit                             |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **716** ✓, site **562** ✓, contrat **34** ✓. Intégration sur une base neuve : **289** ✓.
- Navigateur (téléphone et ordinateur) : installation, sécurité et accessibilité, **34** ✓. Les autres parcours
  tournent dans la CI.
- Chrome : aucun obstacle à l'installation, et le lien demande bien sa fenêtre. Défaut trouvé pendant cet essai et corrigé :
  la proposition du navigateur arrivait avant notre écoute.
- `pnpm audit --audit-level high --prod` : aucune faille connue ; Gitleaks v8.30.1 ✓.
- Particularité : le moteur Prisma n'était pas téléchargeable ici ; les migrations ont été appliquées avec `psql`, sur
  PostgreSQL 16. La CI les rejoue avec Prisma.

## 6. Captures d'écran

![Pied de page et centre d'aide](captures/S9-T18_installer.png)

## 7. Limites connues / dette technique

- Pas encore essayé sur un vrai téléphone, surtout iPhone : installation, WhatsApp, téléchargement d'une facture.
- Pas de fonctionnement sans Internet, pas de notifications.
- Sur iPhone, le client peut devoir se reconnecter une fois dans l'application.

## 8. Prochaines étapes

- Essai sur téléphone après la mise en ligne.
- « shop coco » : produits affichés en rupture de stock, et fausses promotions.
