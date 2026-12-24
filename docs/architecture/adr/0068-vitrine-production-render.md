# ADR-0068 — Production en vitrine sur Render, ventes fermées

- **Statut** : Accepté
- **Date** : 2026-12-24
- **Tâche** : S9-T05 (demande du propriétaire)
- **Complète** : [ADR-0012](0012-image-api-migrations.md) (migrations), [ADR-0013](0013-demo-render-api-neon.md) (démo)

## Contexte

Le projet veut être en ligne tout de suite, pour attirer vendeurs et investisseurs, sans budget pour un serveur. La
livraison n'est pas décidée : les produits doivent se voir, pas se commander. L'API vient de passer à l'offre payante de
Render. Le site en ligne est la démo : produits fictifs, paiements simulés, interdit à Google.

## Décision

1. **`SALES_OPEN`**, même variable sur l'API et le site. Absente : **fermées en production**, ouvertes ailleurs.
2. L'**API refuse elle-même** devis et nouvelles commandes (403 `VENTES_FERMEES`) ; une commande déjà créée reste rendue
   avec la même clé d'idempotence. Le site grise, mais n'est pas la protection. Contrat **2.10.0**.
3. En vitrine, le site **ne promet rien qui n'est pas décidé** : frais et délais de livraison, moyens de paiement et retours
   sont masqués ou annoncés « bientôt ». Le faux numéro de téléphone est remplacé
   par celui du propriétaire ; les horaires « 7j/7, 8 h à 20 h » ne sont plus annoncés.
4. Production sur les **services Render existants**, avec une **base Neon neuve**. `prepare-production.js` (Pre-Deploy
   Command) applique les migrations et crée les 112 rayons, sans produit ; en production, il
   refuse une base qui contient des données de démonstration.
5. **La base gratuite doit pouvoir dormir** : `/api/health/live` ne l'interroge pas, et les tâches liées aux commandes
   passent de chaque minute à chaque heure quand les ventes sont fermées.

Choix du 2026-12-24 : options recommandées retenues sans être reposées (ta demande du 2026-10-23).

## Conséquences

- Ouvrir les ventes = changer une variable, sans recoder.
- La démo publique disparaît ; elle reste possible sur le poste ([en-ligne-docker.md](../../guides/en-ligne-docker.md)).

### Risques acceptés

- Base gratuite : arrêt si le quota mensuel est dépassé, 6 heures d'historique seulement. Acceptable sans commande ;
  à revoir **avant** d'ouvrir les ventes.
- Pas de vérification d'identité des vendeurs pendant la vitrine : aucun versement n'a lieu, et on ne garde pas de pièces
  d'identité sur cet hébergement.
- Si les deux services ont des valeurs différentes, l'API l'emporte : au pire, une commande refusée avec un message clair.

## Alternatives écartées

- **Laisser la démo indexée par Google** : produits et avis fictifs présentés comme vrais.
- **Retirer le code de commande** : à refaire plus tard ; le réglage suffit.
- **Serveur VPS tout de suite** : c'est la cible (ADR-0043), quand le budget existera.
