# ADR-0087 - Mises à jour regroupées et port 443 occupé dans la CI

- **Statut** : Accepté ; point 3 remplacé par [ADR-0089](0089-caddy-adresse-locale-ci.md)
- **Date** : 2026-12-26
- **Tâche** : S9-T23

## Contexte

Cinq PR Dependabot attendaient, dont trois depuis novembre. Par ailleurs, les contrôles ZAP échouaient souvent au démarrage de
Caddy : le port 443 de la machine GitHub était déjà pris. Il fallait les relancer à la main.

## Décision

1. **Une seule PR** pour les cinq mises à jour : une CI complète et une seule fusion. Dependabot ferme les siennes ensuite.
2. **Chaque empreinte d'action GitHub est comparée à l'étiquette officielle** de son dépôt avant d'être acceptée.
3. **Caddy : six essais au plus** au lieu d'un, dix secondes entre deux. Chaque échec écrit dans le journal quel programme occupe le
   port. Le sixième échec arrête le contrôle : une vraie panne reste visible.

## Conséquences

- PostgreSQL passe en 18.7 sur la pile serveur, plus récente que la version proposée par Dependabot. Aucune action manuelle : ce
  serveur n'est pas encore en service (la production utilise Neon).
- Aucun changement du contrat, de la base ni des variables.
- Une panne de démarrage de Caddy met environ une minute de plus à être signalée.

## Alternatives écartées

- **Arrêter le programme qui occupe le port** : il n'est pas encore connu, et il peut servir à la machine GitHub.
- **Changer de port dans la CI** : elle ne testerait plus la même configuration que le serveur.
