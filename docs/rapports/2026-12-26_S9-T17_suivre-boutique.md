# Rapport — S9-T17 : suivre une boutique

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-26                      |
| **Sprint / tâches**                             | S9 — S9-T17                     |
| **Version**                                     | v0.9.x ; contrat 2.13.0         |
| **Sections du cahier d'architecture modifiées** | §3.54 (nouvelle) — version 4.51 |

## 1. Résumé

Un client suit les boutiques qu'il aime et reçoit leurs nouveautés dans un seul e-mail par semaine au plus.

## 2. Fonctionnalités livrées

| Pour    | Ce qui change                                                            | Où                    |
| ------- | ------------------------------------------------------------------------ | --------------------- |
| Client  | Bouton « Suivre » ; sans compte : connexion, puis retour sur la boutique | `/boutique/…`         |
| Client  | Liste des boutiques suivies, arrêt ou reprise des e-mails                | `/compte/boutiques`   |
| Client  | Arrêt depuis le lien de chaque e-mail, sans connexion                    | `/arreter-les-emails` |
| Vendeur | Nombre de clients qui suivent sa boutique                                | `/vendeur/boutique`   |

## 3. Décisions techniques

[ADR-0080](../architecture/adr/0080-suivre-une-boutique.md).

## 4. Sécurité

Politique de confidentialité et registre des traitements complétés ; suivi présent dans la copie des données et effacé avec
le compte. Relecture indépendante (agent séparé, avant la PR) : 0 critique, 1 haute, 4 moyennes, 3 faibles.

| Problème relevé                                                     | Correction                                                        |
| ------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Haute : une adresse refusée bloquait les e-mails des autres clients | Refus, panne et délai dépassé distingués ; tests                  |
| Moyenne : nouveautés perdues si la base échoue après la réservation | Réservation annulée ; 2 minutes de marge ; test                   |
| Moyenne : bouton d'arrêt refusé (403) sans JavaScript               | Réglage corrigé, aussi sur « Ce n'était pas moi » (défaut ancien) |
| Moyenne : même e-mail envoyé deux fois après un délai dépassé       | Réservation gardée ; test                                         |
| Moyenne : la boutique officielle n'annonçait jamais rien            | Elle ne se suit pas                                               |
| Faible : texte faux quand les e-mails sont arrêtés                  | Message selon le réglage                                          |
| Faible : reprise inexacte des anciens produits                      | Migration corrigée                                                |
| Faible : suivi recréé pendant la suppression d'un compte            | Compte verrouillé d'abord                                         |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **716** ✓, site **554** ✓, contrat **34** ✓.
- Intégration sur une base PostgreSQL 16 neuve : **289** ✓, dont 10 nouveaux. La CI rejoue tout sur PostgreSQL 18.
- Essai dans un vrai navigateur : connexion puis suivi, liste, arrêt et reprise des e-mails, lien d'arrêt avec et sans
  JavaScript, nombre chez le vendeur.
- `pnpm audit --audit-level high --prod` : aucune faille connue. Gitleaks v8.30.1 : deux fausses alertes au premier envoi (un
  identifiant inventé dans deux tests), remplacées par une valeur au hasard et justifiées dans `.gitleaksignore` ; ✓ ensuite.
- Envoi réel par Brevo : à vérifier en ligne.

## 6. Captures d'écran

![Page de la boutique](captures/S9-T17_boutique.png)
![Boutiques suivies](captures/S9-T17_compte.png)

## 7. Limites connues / dette technique

- 100 e-mails par jour au plus : environ 700 clients par semaine.
- Pas de reprise des produits validés pendant les minutes du déploiement.

## 8. Prochaines étapes

- Site installable sur le téléphone, avec notifications.
