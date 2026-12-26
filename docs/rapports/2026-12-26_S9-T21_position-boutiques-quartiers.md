# Rapport — S9-T21 : lieu exact des boutiques, quartiers et position

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-26                      |
| **Sprint / tâches**                             | S9 — S9-T21                     |
| **Version**                                     | v0.9.x ; contrat 2.16.0         |
| **Sections du cahier d'architecture modifiées** | §3.58 (nouvelle) — version 4.55 |

## 1. Résumé

Un vendeur peut indiquer où se trouve exactement sa boutique. La liste des quartiers suit la liste officielle. Un client peut,
s'il l'accepte, trouver sa ville et les boutiques proches avec sa position.

## 2. Fonctionnalités livrées

- **Vendeur**, « Ma boutique » et demande d'ouverture : point de repère (« Face au marché, portail bleu ») et position GPS.
- **Client**, page d'une boutique : le repère et « Voir sur la carte » ; `/boutiques` : « Trier par distance » ; choix de la ville :
  « Trouver ma ville avec ma position ».
- **Quartiers** : Libreville (avec Akanda, Owendo, Ntoum) 22 → 220, Port-Gentil 81, Franceville 50, Oyem 37, Makokou 34,
  Koulamoutou 32, Lambaréné 27, Mouila 24, Moanda 20, Tchibanga 15.

## 3. Décisions techniques

[ADR-0084](../architecture/adr/0084-position-boutiques-quartiers.md). Choix : lieu facultatif et public, position du client gardée
sur son appareil, lien vers Google Maps au lieu d'une carte intégrée.

## 4. Sécurité

Relecture indépendante (agent séparé, avant la PR) : 0 critique, 0 haute, 2 moyennes, 7 faibles. Aucune fuite de position trouvée.

| Problème relevé                                                                | Correction                                              |
| ------------------------------------------------------------------------------ | ------------------------------------------------------- |
| Moyenne : 59 quartiers (« Owendo — … ») ignorés par le tri de l'annuaire       | Tiret accepté ; un test vérifie tous les noms           |
| Moyenne : position imprécise (ordinateur) affichée comme exacte                | Refusée au-delà de 1 km (distance) ou 20 km (ville)     |
| Faible : réponse GPS tardive qui remplaçait une ville choisie à la main        | Le choix fait à la main l'emporte                       |
| Faible : ancien repère publié après un changement de ville                     | Repère et position vidés                                |
| Faible : tri présenté comme complet alors qu'il porte sur la page              | Texte corrigé                                           |
| Faible : nouvelle demande après un refus qui effaçait le lieu                  | Champs absents gardés ; test                            |
| Faible : position rangée parmi les éléments « sans consentement » ; ADR absent | Partie séparée, registre T9 complété, ADR-0084 écrit    |
| Faible : quartier trop large (« Akébé ») mal classé                            | L'aide demande de choisir le quartier le plus précis    |
| Faible : JavaScript ajouté à toutes les pages                                  | Fenêtre de la ville téléchargée à la première ouverture |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **720** ✓, site **573** ✓, contrat **34** ✓. Intégration sur une base neuve : **297** ✓.
- Navigateur (mobile, position simulée) : 50 parcours ✓, dont accord donné, accord refusé et aucune position dans les requêtes. Un
  parcours échoue ici seulement (« aperçu WhatsApp » : il attend l'adresse de test de la CI) ; la CI le rejoue.
- `pnpm audit --audit-level high --prod` et Gitleaks v8.30.1 : ✓.
- Migration appliquée avec `psql` sur PostgreSQL 16 (moteur Prisma non téléchargeable ici) ; la CI la rejoue avec Prisma.

## 6. Captures d'écran

![Ville trouvée et boutiques par distance](captures/S9-T21_position.png)

## 7. Limites connues / dette technique

- La position donne la ville, pas le quartier.
- Bitam, Mitzic et Lastourville : liste inchangée, la loi n'y nomme pas de quartier.
- Quelques anciens noms de quartier ne figurent pas dans la loi. Ils sont gardés ; à relire par le propriétaire.
- Le tri par distance porte sur les 24 boutiques de la page.

## 8. Prochaines étapes

- Les vendeurs actuels peuvent compléter leur lieu dans « Ma boutique ».
- S9-T22 : boutique officielle Kemdia, cachée de la liste tant qu'elle est vide.
