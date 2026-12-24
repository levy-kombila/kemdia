import type { AppConfig } from "./env.js";

/**
 * Rythme des tâches de fond liées aux commandes (paiements en retard, factures, e-mails de livraison et aux vendeurs).
 *
 * - Ventes ouvertes : chaque minute.
 * - Vitrine (S9-T05, ADR-0068) : chaque heure, avec les autres ménages. Aucune commande n'arrive, et une requête par
 *   minute empêcherait la base Neon gratuite de s'endormir : son quota mensuel serait épuisé avant la fin du mois. Une
 *   commande passée avant la fermeture reste traitée, avec un peu de retard.
 */
export function orderJobsEveryMs(config: Pick<AppConfig, "SALES_OPEN">): number {
  return config.SALES_OPEN ? 60_000 : 60 * 60_000;
}
