# Rapport — S9-T13 : une seule file pour les images de l'API

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-25                      |
| **Sprint / tâches**                             | S9 — S9-T13                     |
| **Version**                                     | v0.9.x ; contrat 2.12.1         |
| **Sections du cahier d'architecture modifiées** | §3.50 (nouvelle) — version 4.47 |

## 1. Résumé

L'API traite maintenant une seule image à la fois et refuse les images trop lourdes à ouvrir. Quelques fichiers piégés ne
peuvent plus remplir sa mémoire et la faire redémarrer.

## 2. Fonctionnalités livrées

| Pour    | Ce qui change                                                                                                           |
| ------- | ----------------------------------------------------------------------------------------------------------------------- |
| API     | Une file commune : produits, pièces d'identité, profils, publicités, logos et couvertures                               |
| Vendeur | Trop d'envois en même temps : « Trop de demandes. Patientez un instant », au lieu de « le serveur a mis trop de temps » |
| Client  | Photo de profil : 35 secondes d'attente au lieu de 5 à 15                                                               |
| Tous    | Message clair quand l'image a trop de pixels : « enregistrez-la en plus petit »                                         |

## 3. Décisions techniques

[ADR-0076](../architecture/adr/0076-file-commune-images.md).

## 4. Sécurité

Mémoire ajoutée au pic, mesurée ici sur le vrai code de l'API, avec des images fabriquées :

| Essai                                                  | Avant  | Après        |
| ------------------------------------------------------ | ------ | ------------ |
| PNG entrelacé de 40 mégapixels, 8 envois ensemble      | 784 Mo | refusé, 1 Mo |
| Pire image encore acceptée, 20 envois par groupes de 5 | —      | 279 Mo       |
| JPEG ordinaire de 40 mégapixels, 20 envois             | —      | 126 Mo       |

### Relecture indépendante (agent séparé, avant la PR) : 0 critique, 1 haute, 4 moyennes, 3 basses

| Problème relevé                                                          | Correction                                                     |
| ------------------------------------------------------------------------ | -------------------------------------------------------------- |
| Haute : un WebP contournait la limite de mémoire                         | Limite par format, plus stricte pour le WebP et le PNG ; tests |
| Moyenne : le filtre d'entrée répondait 503 sans code, lu comme une panne | 429 `TROP_DE_REQUETES` ; file de 5 images ; test               |
| Moyenne : un envoi abandonné gardait sa place sans limite de durée       | Refus sans décoder après 15 secondes d'attente ; test          |
| Moyenne : un simple client pouvait ralentir les vendeurs                 | Deux photos de profil au plus dans la file ; test              |
| Moyenne : délai trop court pour la photo de profil                       | 35 secondes pour l'envoi                                       |
| Basse : messages inexacts                                                | Corrigés                                                       |
| Basse : test de la file dépendant de la vitesse de la machine            | Test réécrit sans minuterie                                    |
| Basse : documentation à compléter                                        | ADR, cahier et description de l'API à jour                     |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **697** ✓, site **545** ✓, contrat **34** ✓.
- Intégration sur une base PostgreSQL 16 neuve : **272** ✓. La CI rejoue tout sur PostgreSQL 18.
- `pnpm audit --audit-level high --prod` : aucune faille connue ; Gitleaks v8.30.1 ✓.
- Pas d'essai à la main dans un navigateur : aucun écran ne change, seulement des messages.

## 6. Captures d'écran

Aucun écran modifié.

## 7. Limites connues / dette technique

- Mesures faites dans l'atelier, pas sur Render : à vérifier sur le graphique de mémoire de `kemdia-api`.
- Un WebP de plus de 4 mégapixels ou un PNG de plus de 12,5 est refusé : il faut l'enregistrer en plus petit. Les photos
  de produits ne sont pas concernées, le site les réduit avant l'envoi.
- La file est propre à chaque instance de l'API ; il n'y en a qu'une aujourd'hui.

## 8. Prochaines étapes

- « Suivre cette boutique » et e-mail au client quand elle ajoute des produits.
