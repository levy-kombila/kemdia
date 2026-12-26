# Rapport - S9-T25 : lien d'installation plus visible

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-26                      |
| **Sprint / tâches**                             | S9 - S9-T25                     |
| **Version**                                     | v0.9.x ; contrat inchangé       |
| **Sections du cahier d'architecture modifiées** | §3.62 (nouvelle) - version 4.59 |

## 1. Résumé

« Installer l'application » se trouve maintenant en haut du menu du téléphone et dans la page « Compte ».

## 2. Fonctionnalités livrées

- Téléphone : « Menu », deuxième ligne.
- Page « Compte » : une case de plus, même sans être connecté.
- Android et ordinateur (Chrome, Edge) : la fenêtre d'installation s'ouvre. iPhone : les étapes s'affichent.

## 3. Décisions techniques

[ADR-0088](../architecture/adr/0088-lien-installation-visible.md). Choix : deux endroits fixes plutôt qu'un bandeau.

## 4. Sécurité

Relecture indépendante (agent séparé, avant la PR) : 0 critique, 0 haute, 0 moyenne, 2 faibles.

| Problème relevé                                                          | Correction                       |
| ------------------------------------------------------------------------ | -------------------------------- |
| Faible : au clavier, position perdue dans la page à la fermeture du menu | Retour au bouton « Menu » ; test |
| Faible : ADR-0081 ne citait que le pied de page                          | Complété                         |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **721** ✓, site **573** ✓, contrat **34** ✓. Intégration sur une base neuve : **298** ✓.
- Navigateur, téléphone et ordinateur : 55 parcours ✓, dont ouverture du menu, clic et fermeture au clavier.
- `pnpm audit --audit-level high --prod` et Gitleaks v8.30.1 : ✓.

## 6. Captures d'écran

![Menu et page Compte](captures/S9-T25_installer.png)

## 7. Limites connues / dette technique

- iPhone : Apple ne permet pas d'ouvrir la fenêtre d'installation depuis un site ; seules les étapes s'affichent.
- La fenêtre d'installation réelle n'a pas été essayée sur un vrai téléphone.

## 8. Prochaines étapes

- S9-T03 : espace vendeur et équipe plus complet.
