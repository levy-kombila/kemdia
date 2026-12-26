import { Inject, Injectable } from "@nestjs/common";
import { AuditLog, type AuditContext } from "../../audit/index.js";
import { IdentityError, hasRole } from "../../identity/index.js";
import { assertDeletable } from "../domain/shop.js";
import { VendorsError } from "../domain/vendors-error.js";
import {
  SHOP_CATALOG,
  SHOP_ORDERS,
  SHOP_REPOSITORY,
  VENDORS_TRANSACTION,
  type ShopCatalog,
  type ShopOrders,
  type ShopRepository,
  type VendorsTransaction,
} from "./ports.js";
import type { ShopActor } from "./shop.service.js";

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
 * Une boutique qui figure dans une commande ne se supprime jamais : la commande et sa facture se gardent dix ans.
 */
@Injectable()
export class ShopClosureService {
  constructor(
    @Inject(SHOP_REPOSITORY) private readonly shops: Pick<ShopRepository, "lockById" | "delete">,
    @Inject(VENDORS_TRANSACTION) private readonly tx: VendorsTransaction,
    @Inject(SHOP_CATALOG) private readonly catalog: ShopCatalog,
    @Inject(SHOP_ORDERS) private readonly orders: ShopOrders,
    @Inject(AuditLog) private readonly audit: Pick<AuditLog, "record">,
  ) {}

  async delete(
    actor: ShopActor,
    shopId: string,
    confirmName: string,
    context: AuditContext,
  ): Promise<ShopClosure> {
    // Vérifié par la route ET ici : la seule action de l'équipe qu'on ne peut pas défaire
    if (!hasRole(actor.roles, "admin")) {
      throw new IdentityError("ACCES_REFUSE", "action réservée aux administrateurs");
    }
    return this.tx.run(async () => {
      const shop = await this.shops.lockById(shopId);
      if (!shop) throw new VendorsError("BOUTIQUE_INTROUVABLE", "boutique introuvable");
      assertDeletable(shop, { adminId: actor.accountId, confirmName });
      const removed = await this.catalog.deleteShop(shop.id);
      // APRÈS le verrou de ses produits : une commande passée juste avant la suspension est alors terminée et visible
      if (await this.orders.existForShop(shop.id)) {
        throw new VendorsError(
          "BOUTIQUE_A_GARDER",
          "des commandes la concernent, et elles doivent être gardées : laissez la boutique suspendue",
        );
      }
      await this.shops.delete(shop.id);
      await this.audit.record({
        action: "shop.deleted",
        actor: { type: "account", id: actor.accountId },
        target: { type: "shop", id: shop.id },
        details: {
          name: shop.name,
          from: shop.status,
          products: removed.products,
          sharedListings: removed.sharedListings,
        },
        context,
      });
      return { id: shop.id, name: shop.name, ...removed };
    });
  }
}
