import { SHOP_CLOSURE_WAIT_DAYS } from "@kemdia/contracts/constants";
import { Inject, Injectable } from "@nestjs/common";
import { AuditLog, type AuditContext } from "../../audit/index.js";
import { IdentityError, hasRole } from "../../identity/index.js";
import { assertDeletable } from "../domain/shop.js";
import { VendorsError } from "../domain/vendors-error.js";
import {
  LISTING_REVIEWS,
  SHOP_CATALOG,
  SHOP_ORDERS,
  SHOP_REPOSITORY,
  VENDORS_TRANSACTION,
  type ListingReviews,
  type ShopCatalog,
  type ShopOrders,
  type ShopOrdersSummary,
  type ShopRepository,
  type VendorsTransaction,
} from "./ports.js";
import type { ShopActor } from "./shop.service.js";

const DAY_MS = 24 * 3_600_000;

export interface ShopClosure {
  id: string;
  name: string;
  products: number;
  sharedListings: number;
}

/**
 * Fermeture définitive d'une boutique (S9-T20, ADR-0083), par un administrateur : boutique, dossier de vérification,
 * offres, fiches, photos et abonnés disparaissent, et une ligne reste au journal d'audit. Tout ou rien.
 *
 * Boutique qui a eu des commandes (S9-T31, ADR-0096) : elles doivent être terminées, et le vendeur payé. Commandes et
 * factures restent (dix ans), avec le nom et la ville de la boutique dans `closed_shops`.
 */
@Injectable()
export class ShopClosureService {
  constructor(
    @Inject(SHOP_REPOSITORY)
    private readonly shops: Pick<
      ShopRepository,
      "findById" | "lockById" | "delete" | "recordClosed"
    >,
    @Inject(VENDORS_TRANSACTION) private readonly tx: VendorsTransaction,
    @Inject(SHOP_CATALOG) private readonly catalog: ShopCatalog,
    @Inject(SHOP_ORDERS) private readonly orders: ShopOrders,
    @Inject(LISTING_REVIEWS) private readonly reviews: Pick<ListingReviews, "removeReviews">,
    @Inject(AuditLog) private readonly audit: Pick<AuditLog, "record">,
  ) {}

  /** Où en sont ses commandes, montré à l'administrateur AVANT la fermeture : ce qu'il confirme avoir payé (S9-T31). */
  async preview(actor: ShopActor, shopId: string): Promise<ShopOrdersSummary> {
    if (!hasRole(actor.roles, "admin")) {
      throw new IdentityError("ACCES_REFUSE", "action réservée aux administrateurs");
    }
    if (!(await this.shops.findById(shopId))) {
      throw new VendorsError("BOUTIQUE_INTROUVABLE", "boutique introuvable");
    }
    return this.orders.summaryForShop(shopId);
  }

  async delete(
    actor: ShopActor,
    shopId: string,
    confirm: { name: string; settled: boolean },
    context: AuditContext,
  ): Promise<ShopClosure> {
    // Vérifié par la route ET ici : la seule action de l'équipe qu'on ne peut pas défaire
    if (!hasRole(actor.roles, "admin")) {
      throw new IdentityError("ACCES_REFUSE", "action réservée aux administrateurs");
    }
    return this.tx.run(async () => {
      const shop = await this.shops.lockById(shopId);
      if (!shop) throw new VendorsError("BOUTIQUE_INTROUVABLE", "boutique introuvable");
      assertDeletable(shop, { adminId: actor.accountId, confirmName: confirm.name });
      const removed = await this.catalog.deleteShop(shop.id);
      // APRÈS le verrou de ses produits : une commande passée juste avant la suspension est alors terminée et visible
      const now = new Date();
      const past = await this.orders.summaryForShop(shop.id);
      assertOrdersClosed(past, confirm.settled, now);
      await this.reviews.removeReviews(removed.removedListings);
      await this.shops.delete(shop.id);
      if (past.orders > 0) {
        await this.shops.recordClosed({
          shopId: shop.id,
          name: shop.name,
          city: shop.city,
          orders: past.orders,
          deliveredOrders: past.delivered,
          deliveredAmount: past.deliveredAmount,
          closedBy: actor.accountId,
          closedAt: now,
        });
      }
      await this.audit.record({
        action: "shop.deleted",
        actor: { type: "account", id: actor.accountId },
        target: { type: "shop", id: shop.id },
        details: {
          name: shop.name,
          from: shop.status,
          products: removed.products,
          sharedListings: removed.sharedListings,
          orders: past.orders,
          ...(past.delivered > 0 ? { deliveredAmount: past.deliveredAmount, settled: "oui" } : {}),
        },
        context,
      });
      return {
        id: shop.id,
        name: shop.name,
        products: removed.products,
        sharedListings: removed.sharedListings,
      };
    });
  }
}

/** Plus rien à livrer, à encaisser, à reprendre ni à payer au vendeur. */
function assertOrdersClosed(past: ShopOrdersSummary, settled: boolean, now: Date): void {
  if (past.unfinished > 0) {
    throw new VendorsError(
      "BOUTIQUE_A_GARDER",
      `commandes pas encore terminées ou encaissées : ${past.unfinished}`,
    );
  }
  // Date absente (base corrigée à la main) : on ne sait pas, donc on refuse
  if (
    past.delivered > 0 &&
    now.getTime() - (past.lastDeliveredAt ?? now).getTime() < SHOP_CLOSURE_WAIT_DAYS * DAY_MS
  ) {
    throw new VendorsError(
      "LIVRAISON_RECENTE",
      `attendez ${SHOP_CLOSURE_WAIT_DAYS} jours après la dernière livraison : un retour est encore possible`,
    );
  }
  if (past.delivered > 0 && !settled) {
    throw new VendorsError(
      "VERSEMENT_A_CONFIRMER",
      "la boutique a vendu : confirmez que le vendeur a reçu tout ce qui lui est dû",
    );
  }
}
