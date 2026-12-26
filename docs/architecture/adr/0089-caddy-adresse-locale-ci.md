# ADR-0089 - Caddy sur 127.0.0.1 dans la CI

- **Statut** : Accepté ; remplace le point 3 de [ADR-0087](0087-mises-a-jour-regroupees.md)
- **Date** : 2026-12-26
- **Tâche** : S9-T27

## Contexte

Les contrôles ZAP échouaient au hasard : « port 443 already in use ». Le journal ajouté par S9-T23 a montré la cause : sur certaines
machines, GitHub fait tourner son programme `outbound-proxy` sur 127.0.0.2:443. Il y reste : réessayer ne sert à rien.

## Décision

Dans la CI seulement, un fichier `compose.override.yml` fait écouter Caddy sur 127.0.0.1 au lieu de toutes les adresses. Tous nos
tests passent déjà par `localhost`. Si Caddy ne démarre pas, le contrôle échoue tout de suite et dit qui occupe le port.

## Conséquences

- `deploy/proxy/compose.yml`, donc le vrai serveur, ne change pas.
- La CI ne vérifie plus que Caddy écoute sur toutes les adresses.

## Alternatives écartées

- **Arrêter le programme de GitHub** : il gère les sorties réseau de la machine.
- **Garder les six essais** : une minute perdue, sans résultat.
