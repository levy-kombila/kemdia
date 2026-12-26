# ADR-0078 — E-mails des décisions aux vendeurs

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Tâche** : S9-T15 (retour de l'utilisateur)

## Contexte

Le site annonçait « vous serez prévenu par e-mail » au vendeur, mais aucun e-mail n'était écrit pour les décisions de
l'équipe. Seuls partaient les codes, les alertes de sécurité, les factures, la livraison et « nouvelle commande ».
Brevo gratuit permet 300 e-mails par jour, partagés avec les codes de connexion.

## Décision

1. Chaque décision écrit un avis en base **dans la même transaction**. L'e-mail part ensuite : un envoi lent ou en panne ne
   bloque jamais l'équipe.
2. **Un e-mail par boutique**, qui réunit tous ses avis. Produits et images attendent 10 minutes pour être réunis ;
   boutique et vérification partent tout de suite.
3. Un avis par sujet : la dernière décision remplace la précédente. Si le vendeur modifie son produit ou son image, l'avis
   pas encore parti est annulé.
4. Pas de passage régulier : la tâche se réveille à l'heure du prochain avis. Une requête par minute empêcherait la base
   gratuite de dormir (ADR-0068).
5. Cinq essais sur plus de 24 heures (le quota de Brevo se remet à zéro chaque jour) ; avis effacé une fois envoyé, ou
   après 7 jours.
6. Le motif d'un refus de **vérification** n'est jamais dans l'e-mail : il peut parler d'une pièce d'identité.
7. Pas de clé étrangère vers `shops` : elle créait un interblocage avec la suspension d'une boutique.

## Conséquences

- Aucune nouvelle variable : `EMAIL_TRANSPORT` et `PUBLIC_SITE_URL` existent déjà.
- Les décisions prises avant cette version n'ont pas d'e-mail.
- Même migration : un client dont la demande de boutique a été refusée peut maintenant supprimer son compte.

## Alternatives écartées

- **Envoyer pendant la décision** : une panne de Brevo bloquerait l'équipe, ou l'e-mail serait perdu.
- **Un e-mail par produit** : 50 produits validés prendraient 50 des 300 e-mails du jour.
