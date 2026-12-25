# ADR-0076 — Une seule file pour les images de l'API

- **Statut** : Accepté
- **Date** : 2026-12-25
- **Tâche** : S9-T13

## Contexte

L'API tourne avec 512 Mo de mémoire. Cinq traitements réencodaient les images, chacun avec sa propre file : jusqu'à 8 en
même temps. Un petit fichier piégé peut demander beaucoup de mémoire : huit envois du même PNG de 40 mégapixels ont fait
monter un essai à **881 Mo**. L'API aurait redémarré.

## Décision

1. **Une image à la fois pour toute l'API** (`apps/api/src/images/image-queue.ts`), un seul fil de calcul, aucun cache.
2. **Attente bornée** : 5 images en cours ou en attente, 15 secondes au plus. Au-delà : 429 `TROP_DE_REQUETES`.
3. **Deux photos de profil au plus dans la file** : un client ne doit pas bloquer les vendeurs.
4. **Limite selon le format**, d'après les mesures : JPEG ordinaire 40 mégapixels (photo de téléphone), JPEG progressif et
   PNG 12,5, WebP et PNG entrelacé 4.

La file lève directement une `BusinessException` (socle `http`) au lieu d'une erreur propre à chaque module : la réponse
est la même partout, et cinq conversions identiques n'apporteraient rien.

## Conséquences

- Contrat 2.12.1 : « trop d'envois en même temps » répond 429 avec un code (avant : 503 sans code, lu par le site comme
  une panne).
- Plusieurs vendeurs qui envoient ensemble attendent un peu plus : environ 0,2 à 0,5 seconde par image ici, davantage sur
  un petit serveur.
- La file est propre à chaque instance de l'API (une seule aujourd'hui).

## Alternatives écartées

- **40 mégapixels pour tous les formats** : la mémoire dépend du format, pas seulement du nombre de pixels.
- **Un service séparé pour les images** : plus sûr, mais payant ; à revoir si le site grandit.
