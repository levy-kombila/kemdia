# Rapport — S9-T15 : e-mails des décisions aux vendeurs

|                                                 |                                 |
| ----------------------------------------------- | ------------------------------- |
| **Date**                                        | 2026-12-26                      |
| **Sprint / tâches**                             | S9 — S9-T15                     |
| **Version**                                     | v0.9.x ; contrat inchangé       |
| **Sections du cahier d'architecture modifiées** | §3.52 (nouvelle) — version 4.49 |

## 1. Résumé

Le vendeur reçoit maintenant un e-mail quand l'équipe décide pour sa boutique, ses produits, sa vérification ou ses images.
Ces e-mails n'avaient jamais été écrits, alors que le site les annonçait.

## 2. Fonctionnalités livrées

- Boutique : demande reçue, validée, rouverte, refusée (avec le motif), suspendue (avec le motif).
- Produit : validé, refusé (avec le motif), retiré de la vente (avec le motif).
- Vérification : acceptée, à corriger. Logo et couverture : en ligne, refusés. Proposition de correction : traitée.
- Plusieurs décisions proches : un seul e-mail.
- Suppression de compte possible après une demande de boutique refusée (défaut ancien, trouvé par un nouveau test).

## 3. Décisions techniques

[ADR-0078](../architecture/adr/0078-emails-decisions-vendeurs.md).

## 4. Sécurité

L'e-mail part seulement à l'adresse vérifiée du propriétaire. Les textes saisis sont échappés. Ni adresse ni contenu dans
les journaux.

### Relecture indépendante (agent séparé, avant la PR) : 1 élevée, 3 moyennes, 4 faibles

| Problème relevé                                                            | Correction                                                     |
| -------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Élevée : interblocage entre une décision sur un produit et sur sa boutique | Clé étrangère retirée ; test                                   |
| Moyenne : ventes fermées, envoi une fois par heure seulement               | Réveil à l'heure du prochain avis ; tests                      |
| Moyenne : avis perdu si le quota Brevo est épuisé                          | Essais étalés sur plus de 24 heures ; abandon écrit au journal |
| Moyenne : fusion de fiches et propositions de correction oubliées          | Avis ajoutés                                                   |
| Faible : boutique rouverte annoncée comme une première validation          | Texte propre                                                   |
| Faible : chemin indiqué absent pour certains vendeurs                      | Adresse directe `/vendeur`                                     |
| Faible : avis périmé si le vendeur a changé l'élément                      | Avis annulé ; tests                                            |
| Faible : doublon possible avec deux instances                              | Heure relue pour chaque boutique, réservation de 2 minutes     |

## 5. Qualité

- Format, lint, typecheck et build : ✓.
- Tests unitaires : API **707** ✓, site **546** ✓, contrat **34** ✓.
- Intégration sur une base PostgreSQL 16 neuve : **279** ✓, dont 7 nouveaux. La CI rejoue tout sur PostgreSQL 18.
- Tests de bout en bout : la mesure d'accessibilité attend maintenant le titre de la page. Un premier passage de la CI avait
  échoué parce qu'elle mesurait la page pendant un changement de page.
- `pnpm audit --audit-level high --prod` : aucune faille connue ; Gitleaks v8.30.1 ✓.
- Essai réel de l'API lancée comme en production (ventes fermées, fausse boîte e-mail) : e-mail reçu 12 secondes après une
  demande de boutique. L'envoi par Brevo reste à vérifier en ligne.

## 6. Captures d'écran

Aucun écran modifié.

## 7. Limites connues / dette technique

- Pas de réserve d'e-mails pour les codes de connexion dans le quota de 300 par jour.
- Les décisions prises avant cette version ne sont pas annoncées.
- L'équipe ne reçoit pas d'e-mail quand une nouvelle demande arrive : elle la voit sur son tableau de bord.

## 8. Prochaines étapes

- « Suivre cette boutique » et e-mail au client quand elle ajoute des produits.
