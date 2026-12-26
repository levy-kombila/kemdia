# Rapport - S9-T28 : article perdu pendant le chargement du panier

|                                                 |                           |
| ----------------------------------------------- | ------------------------- |
| **Date**                                        | 2026-12-26                |
| **Sprint / tâches**                             | S9 - S9-T28               |
| **Version**                                     | v0.9.x ; contrat inchangé |
| **Sections du cahier d'architecture modifiées** | §3.65 - version 4.63      |

## 1. Résumé

Un article ajouté avant la fin du chargement du panier n'est plus perdu. La cause supposée est confirmée par un test.

## 2. Fonctionnalités livrées

- Client connecté, réseau lent : l'ajout attend, puis part vers le compte. Si le serveur ne répond pas, il reste dans le navigateur.
- Second défaut trouvé et corrigé : juste après la connexion, un ajout pouvait faire doubler les quantités de l'ancien panier.
- Test « code promo DEMO10 » : il simule maintenant ce réseau lent, et attend que l'ajout soit enregistré avant de changer de page.

## 3. Décisions techniques

[ADR-0092](../architecture/adr/0092-panier-modifications-en-attente.md). Choix : ne pas bloquer le bouton pendant le chargement ;
« Vider » ne touche pas aux produits du compte que le client n'a pas encore vus.

## 4. Sécurité

Relecture indépendante (agent séparé, avant la PR) : aucun problème bloquant.

| Problème relevé                                                              | Correction                                                           |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Faible : « Vider » pouvait oublier des articles si un autre onglet avait agi | Corrigé : le panier affiché au début de l'attente sert de référence  |
| Faible : commentaire trop optimiste sur les doubles réunions                 | Commentaire corrigé, cas écrit dans l'ADR                            |
| Faible : tests absents (déconnexion et quantité pendant l'attente)           | Deux tests ajoutés                                                   |
| Moyen/faible : ajout perdu si la page est rechargée pendant l'attente        | Accepté, écrit dans l'ADR                                            |
| Faible : quantité du compte remplacée par celle choisie pendant l'attente    | Accepté, écrit dans l'ADR                                            |
| Faible : déconnexion pendant l'attente, l'ajout reste dans le navigateur     | Accepté : seul l'ajout du client y reste, jamais le panier du compte |

## 5. Qualité

- 8 nouveaux tests du panier ; 6 d'entre eux, écrits avant la correction, échouaient.
- Parcours réels achat et panier du compte, téléphone et ordinateur : 10 sur 10.
- Format, lint, typecheck, build, tests unitaires, tests d'intégration sur une base PostgreSQL neuve : ✓.
- `pnpm audit --audit-level high --prod` et Gitleaks v8.30.1 : ✓.

## 6. Captures d'écran

Aucune : rien ne change à l'écran.

## 7. Limites connues / dette technique

- Voir les cas acceptés dans l'ADR-0092.
- Relevé, déjà présent avant : compte changé dans un autre onglet, l'onglet ouvert ne recharge pas son panier tout seul.

## 8. Prochaines étapes

- S9-T26 : mises à jour majeures, testées à part.
