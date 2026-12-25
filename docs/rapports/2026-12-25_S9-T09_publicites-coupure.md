# Rapport — S9-T09 : publicités, supporter une coupure du site

|                                                 |                                          |
| ----------------------------------------------- | ---------------------------------------- |
| **Date**                                        | 2026-12-25                               |
| **Sprint / tâches**                             | S9 — S9-T09 (erreurs vues en production) |
| **Version**                                     | v0.9.x ; contrat 2.11.0 (inchangé)       |
| **Sections du cahier d'architecture modifiées** | §3.45 (nouvelle) — version 4.42          |

## 1. Résumé

Quand le site ne répond pas pendant l'enregistrement d'une publicité, l'image est renvoyée toute seule et le texte saisi
reste à l'écran. Avant, la page d'erreur remplaçait le formulaire.

## 2. Fonctionnalités livrées

| Élément          | Ce qui change                                                                           | Où                |
| ---------------- | --------------------------------------------------------------------------------------- | ----------------- |
| Image            | 3 nouveaux essais automatiques, puis un message avec le code de l'erreur                | `send-image.ts`   |
| Formulaire       | Message clair et texte gardé ; message à part si la page date d'avant une mise en ligne | `BannerForm.tsx`  |
| Relais de photos | API injoignable : « réessayez », sans fermer la session (équipe et vendeurs)            | `upload-relay.ts` |

## 3. Décisions techniques

[ADR-0071](../architecture/adr/0071-coupures-publicites.md). S9-T08 reste réservé à la mise à jour de `next`.

**Cause.** Les deux écrans ont été reproduits à l'identique en remplaçant la réponse du site par une page 502. Sans
coupure, création, images et enregistrement marchent en local avec la même version. L'origine exacte de la coupure en
production (redémarrage, mise en ligne, réseau) n'est **pas confirmée** : elle se lit dans Render, `kemdia-1`, onglets
_Events_ et _Logs_.

## 4. Sécurité

Contrôle d'origine, rôle, double authentification et limite de débit sont revérifiés à chaque essai. Seul le code HTTP
est affiché, jamais la réponse brute.

### Relecture indépendante (agent séparé, avant la PR) : 0 critique, 2 hautes, 2 moyennes, 4 mineures

| Problème relevé                                                                | Correction                                                        |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Haute : page ouverte avant une mise en ligne, « réessayez » échouait sans fin  | Message à part : copier le texte et recharger ; test              |
| Haute : API injoignable, le relais fermait la session (défaut déjà présent)    | Réponse 503, cookie gardé ; test                                  |
| Moyenne : page quittée, un essai tardif pouvait écraser une image plus récente | Essais annulés ; « Retirer l'image » caché pendant l'envoi ; test |
| Moyenne : « Rechargez la page » faisait perdre le texte                        | Message changé                                                    |
| Mineure : une ligne d'audit en double possible                                 | Acceptée, écrite dans l'ADR                                       |
| Mineure : réponse 200 coupée annoncée comme un échec                           | Traitée comme une coupure : nouvel essai                          |
| Mineure : « Le site redémarre » faux si c'est la connexion du visiteur         | « Le site ne répond pas »                                         |
| Mineure : session finie, pas de lien vers la connexion                         | Non corrigée : le message dit de se reconnecter                   |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **684** ✓, site **533** ✓, contrat **34** ✓.
- Intégration sur une base PostgreSQL 16 neuve : **268** ✓. La CI rejoue tout sur PostgreSQL 18.
- Essai réel dans un navigateur, site construit pour la production : coupure, retour, page ancienne, enregistrement,
  retrait de l'image.
- `pnpm audit --audit-level high --prod` : 0 haute ou critique (9 moyennes, voir S9-T08) ; Gitleaks v8.30.1 ✓.

## 6. Captures d'écran

![Site coupé : nouvel essai et saisie gardée](captures/S9-T09_site-coupe.png)

## 7. Limites connues / dette technique

- La coupure elle-même n'est pas supprimée : l'offre gratuite de Render s'endort après 15 min sans visite.
- « Supprimer » et « Retirer l'image » affichent encore la page d'erreur pendant une coupure (aucune saisie à perdre).
- Une page plus ancienne qu'une mise en ligne doit toujours être rechargée.

## 8. Prochaines étapes

- Lire les événements de `kemdia-1` dans Render à l'heure de l'erreur.
- S9-T08 : `next` en 16.4.5 ou plus.
