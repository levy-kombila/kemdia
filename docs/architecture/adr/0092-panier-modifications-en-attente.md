# ADR-0092 - Modifications du panier pendant son chargement

- **Statut** : Accepté ; complète [ADR-0023](0023-panier-serveur.md)
- **Date** : 2026-12-26
- **Tâche** : S9-T28

## Contexte

Un client connecté pouvait toucher « Ajouter au panier » avant la réponse du serveur (réseau lent). L'article s'affichait, puis le
panier du compte le remplaçait : article perdu, sans message. Un test l'a confirmé. Il a aussi montré un second défaut : juste après
la connexion, l'ajout réécrivait le panier du navigateur sans son identifiant de réunion ; ce panier aurait été réuni deux fois.

## Décision

Entre la demande et la réponse, `CartProvider` est dans l'état `syncing`. Chaque modification s'affiche et attend son tour :

- panier du compte reçu : les modifications lui sont envoyées, dans l'ordre des clics ;
- session refusée ou API injoignable : elles sont gardées dans le panier du navigateur.

Pendant l'attente, le panier du navigateur n'est pas réécrit. « Vider » retire seulement les produits affichés.

## Conséquences

- Aucun changement de l'API ni de la base.
- Accepté : un ajout est perdu si la page est rechargée ou fermée avant la réponse.
- Accepté (déjà dans l'ADR-0023) : si la réunion a réussi mais que sa réponse s'est perdue, et que le client a modifié son panier
  entre-temps, les anciennes quantités sont réunies deux fois. Le client les voit dans son panier.
- Accepté : une quantité choisie pendant l'attente remplace celle du compte pour ce produit ; « Retirer » enlève toute la ligne.
- Accepté : après une déconnexion pendant l'attente, l'ajout reste dans le navigateur. Le panier du compte, lui, n'y entre jamais.

## Alternatives écartées

- **Bloquer le bouton pendant le chargement** : gênant justement pour les clients au réseau lent.
- **Garder l'attente dans le navigateur** : résiste au rechargement, mais ajoute un risque d'envoi en double.
