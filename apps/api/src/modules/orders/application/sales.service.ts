import { Inject, Injectable } from "@nestjs/common";
import { VENDOR_SALES_DAYS } from "@kemdia/contracts/constants";
import { dayStart, shopSales, type ShopSales } from "../domain/shop-sales.js";
import { ORDER_REPOSITORY, type OrderRepository } from "./ports.js";

/** Ventes de tout Kemdia par jour (S9-T03, ADR-0091), calculées à la demande : aucune tâche de fond (ADR-0068). */
@Injectable()
export class SalesService {
  constructor(
    @Inject(ORDER_REPOSITORY) private readonly orders: Pick<OrderRepository, "salesOverall">,
  ) {}

  async overall(now = new Date()): Promise<ShopSales> {
    const rows = await this.orders.salesOverall(dayStart(now, 2 * VENDOR_SALES_DAYS - 1));
    return shopSales(rows, now, VENDOR_SALES_DAYS);
  }
}
