# ADR-0081 — Site installable sur le téléphone

- **Statut** : Accepté
- **Date** : 2026-12-26
- **Tâche** : S9-T18

## Contexte

Un client doit taper l'adresse ou passer par Google pour revenir. Une vraie application (Play Store, App Store) coûte de
l'argent et du travail. Les navigateurs savent poser un site sur l'écran d'accueil s'il fournit une « fiche ».

## Décision

1. Fiche `app/manifest.ts` : nom, couleurs, trois icônes, ouverture sans barre d'adresse, trois raccourcis (Boutiques,
   Promotions, Mes favoris). Ses textes suivent `SALES_OPEN` : ni paiement ni livraison promis en vitrine.
2. **Pas de service worker** (script qui garde des pages dans le téléphone) : Chrome n'en exige plus pour installer.
   Aucune page privée ni ancien prix ne reste donc en mémoire.
3. Une icône « masquable » : Android peut la découper en rond sans couper le « K ».
4. Lien discret « Installer l'application » dans le pied de page. Il ouvre la fenêtre de Chrome ou d'Edge ; ailleurs
   (iPhone), il mène aux explications du centre d'aide. Caché dans l'application installée.
5. La proposition du navigateur est écoutée dès le chargement du script : elle arrive avant que React soit prêt.

## Conséquences

- Aucun coût, aucune variable nouvelle, API inchangée. L'application se met à jour avec le site.
- Sans Internet, l'application n'affiche rien d'utile.
- Chrome n'affiche plus son propre bandeau d'installation : il faut passer par notre lien ou par son menu.
- `id` vaut `/` pour toujours : le changer créerait une deuxième application chez les clients.

## Alternatives écartées

- **Fenêtre d'installation à l'arrivée** : gênante pour un premier visiteur.
- **Notifications du téléphone** : demandent un service worker et l'accord du client ; tâche à part.
- **Applications des magasins** : payantes ; à revoir quand il y aura des recettes.

## Complément

S9-T25 ([ADR-0088](0088-lien-installation-visible.md)) : le lien est aussi dans le menu du téléphone et la page « Compte ».
