import { Inject, Injectable } from "@nestjs/common";
import { VENDOR_LOW_STOCK, VENDOR_SALES_DAYS } from "@kemdia/contracts/constants";
import { VendorCatalog } from "../../catalog/index.js";
import { VendorOrders } from "../../orders/index.js";
import { VendorsError } from "../domain/vendors-error.js";
import {
  FOLLOW_REPOSITORY,
  SHOP_REPOSITORY,
  type FollowRepository,
  type ShopRepository,
} from "./ports.js";

/**
 * Tableau de bord de la boutique du compte connecté (S9-T03, ADR-0090). Lecture seule : aucun verrou ni transaction.
 * L'identifiant de la boutique vient toujours du compte, jamais de la requête.
 */
@Injectable()
export class VendorDashboardService {
  constructor(
    @Inject(SHOP_REPOSITORY) private readonly shops: Pick<ShopRepository, "findByOwner">,
    @Inject(VendorOrders) private readonly orders: Pick<VendorOrders, "activity">,
    @Inject(VendorCatalog) private readonly catalog: Pick<VendorCatalog, "counts">,
    @Inject(FOLLOW_REPOSITORY) private readonly follows: Pick<FollowRepository, "countOf">,
  ) {}

  async get(accountId: string) {
    const shop = await this.shops.findByOwner(accountId);
    if (shop?.status !== "active") {
      throw new VendorsError("BOUTIQUE_INACTIVE", "aucune boutique active pour ce compte");
    }
    // L'une après l'autre : une seule connexion à la base par tableau de bord
    const activity = await this.orders.activity(shop.id, VENDOR_SALES_DAYS);
    const products = await this.catalog.counts(shop.id, VENDOR_LOW_STOCK);
    return { activity, products, followers: await this.follows.countOf(shop.id) };
  }
}
