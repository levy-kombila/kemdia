/**
 * Ventes ouvertes ? (S9-T05, ADR-0068) Lu par le SERVEUR du site au démarrage de chaque page (`SALES_OPEN`).
 *
 * - `false` : vitrine — les produits se voient, la commande et la livraison sont grisées « Bientôt disponible » ;
 * - absente ou autre valeur : fermées en production (rien ne se promet par oubli), ouvertes ailleurs.
 *
 * L'API a le même réglage et refuse elle-même les commandes (`VENTES_FERMEES`) : ceci ne règle que l'affichage.
 * Composants du navigateur : `useSalesOpen()` (SalesProvider), jamais cette fonction.
 */
export function salesOpen(
  env: { SALES_OPEN?: string | undefined; APP_ENV?: string | undefined } = process.env as {
    SALES_OPEN?: string;
    APP_ENV?: string;
  },
): boolean {
  if (env.SALES_OPEN === "true") return true;
  if (env.SALES_OPEN === "false") return false;
  return env.APP_ENV !== "production";
}

export const SALES_CLOSED_LABEL = "Bientôt disponible";
