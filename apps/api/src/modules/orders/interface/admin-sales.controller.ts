import { Controller, Get, Header } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { AdminSales } from "@kemdia/contracts";
import { AccountRateLimit, Authorize } from "../../identity/index.js";
import { SalesService } from "../application/sales.service.js";

/**
 * Ventes de tout Kemdia (`/api/v1/admin/sales`, S9-T03, ADR-0091) : rôle « finance » (ou administrateur) avec double
 * authentification. Totaux par jour seulement : ni client, ni boutique, ni commande. Jamais mis en cache.
 */
@Controller("admin/sales")
@Authorize("finance", { secondFactor: true })
@Throttle({ default: { limit: 30, ttl: 60_000 } })
@AccountRateLimit(30)
export class AdminSalesController {
  constructor(private readonly sales: SalesService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  get(): Promise<AdminSales> {
    return this.sales.overall();
  }
}
