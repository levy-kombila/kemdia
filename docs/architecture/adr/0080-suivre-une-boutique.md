# ADR-0080 — Suivre une boutique

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Tâche** : S9-T17

## Contexte

Un vendeur envoie ses clients vers sa page, mais rien ne les fait revenir. Brevo gratuit permet 300 e-mails par jour,
partagés avec les codes de connexion et les messages aux vendeurs.

## Décision

1. Bouton « Suivre » sur la page d'une boutique, compte nécessaire. La boutique officielle Kemdia ne se suit pas : ses
   produits ne passent pas par la modération, qui note les nouveautés.
2. **Un e-mail par client et par semaine au plus**, toutes boutiques réunies, un jour après la première nouveauté.
   **100 par jour** pour tout le site, de 8 h à 20 h.
3. Une nouveauté est la **première** mise en ligne d'un produit. Un produit corrigé n'est pas annoncé de nouveau.
4. Lien d'arrêt dans chaque e-mail, sans connexion. La page demande un clic : certaines messageries ouvrent les liens
   seules. Le jeton ne permet que d'arrêter ces e-mails.
5. L'envoi est réservé avant de partir. Service en panne : annulé et repris. Adresse refusée ou réponse trop tardive :
   gardé, nouvel essai une semaine plus tard ; les autres clients ne sont pas bloqués par une adresse refusée.
6. Le vendeur voit combien de clients le suivent, jamais qui.

## Conséquences

- Contrat 2.13.0, trois tables, aucune variable nouvelle. Sans `PUBLIC_SITE_URL`, aucun e-mail (pas de lien d'arrêt).
- Au-delà de 700 clients actifs par semaine environ, les e-mails prennent du retard : il faudra une offre payante.
- Un produit validé par l'ancienne version pendant les quelques minutes du déploiement ne sera pas annoncé.

## Alternatives écartées

- **Un e-mail à chaque produit** : trop d'e-mails, quota épuisé, clients fatigués.
- **Notifications du téléphone** : à revoir avec le site installable.
