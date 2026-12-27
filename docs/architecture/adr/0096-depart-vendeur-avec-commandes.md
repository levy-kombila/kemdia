# ADR-0096 - Départ d'un vendeur qui a eu des commandes

- **Statut** : Accepté ; remplace le point 3 de l'[ADR-0083](0083-fermeture-definitive-boutique.md)
- **Date** : 2026-12-27
- **Tâche** : S9-T31

## Contexte

Une boutique qui figurait dans une commande restait suspendue pour toujours. Le vendeur ne pouvait ni partir, ni supprimer son compte,
et son dossier de vérification restait en base. Il fallait régler ce cas avant d'ouvrir les ventes.

## Décision

1. La fermeture définitive accepte une boutique qui a eu des commandes, à trois conditions :
   - toutes ses commandes sont livrées ou annulées, et les paiements à la livraison sont encaissés ;
   - la dernière livraison date de plus de 30 jours (14 jours pour retourner un article, plus le temps de régler le retour) ;
   - si elle a vendu, l'administrateur coche « le vendeur a reçu tout ce que Kemdia lui doit ». L'écran lui montre le montant
     des articles livrés.
2. Commandes et factures restent telles quelles. Une table `vendors.closed_shops` garde l'identifiant, le nom, la ville, le nombre de
   commandes et le montant des articles livrés. Le journal d'audit ne suffit pas : il s'efface après un an.
3. Le reste est effacé comme avant (dossier de vérification compris), et aussi les avis des fiches qui n'ont plus de vendeur.
4. Le vendeur finit d'abord ses commandes : une boutique suspendue ne peut plus y répondre. L'écran de suspension le rappelle.

## Conséquences

- Contrat 2.19.0 : route `GET /admin/shops/{shopId}/closure`, champ facultatif `settled`, erreurs `LIVRAISON_RECENTE` et `VERSEMENT_A_CONFIRMER`. Une migration, aucune variable.
- Rien n'efface encore cette trace après dix ans, comme pour les commandes : à prévoir ensemble.
- Le vendeur peut ensuite supprimer son compte ou refaire une demande.
- Dans une ancienne commande, la photo d'un article effacé ne s'affiche plus ; le nom et le prix restent.
- **En attente du client** : garder ou non le nom légal du vendeur pour la comptabilité (aujourd'hui effacé), le délai de 30 jours, et le
  calcul de ce qui est dû (commission pas encore décidée). C'est irréversible : ne fermer aucune boutique ayant vendu avant sa
  réponse.

## Alternatives écartées

- **Nouveau statut « fermée »** : garderait le compte lié à la boutique et compliquerait tous les écrans.
- **Fermeture par le vendeur lui-même** : utile plus tard, quand les versements seront calculés par le site.
- **Calculer ce qui est dû** : impossible sans la commission.
