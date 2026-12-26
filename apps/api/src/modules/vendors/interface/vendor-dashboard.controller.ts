import { Controller, Get, Header } from "@nestjs/common";
import type { VendorDashboard } from "@kemdia/contracts";
import {
  AccountRateLimit,
  Authorize,
  CurrentSession,
  type AuthenticatedSession,
} from "../../identity/index.js";
import { VendorDashboardService } from "../application/vendor-dashboard.service.js";
import { withVendorsErrors } from "./vendors-http-errors.js";

/**
 * Chiffres de la boutique du compte connecté (`/api/v1/vendors/dashboard`, S9-T03, ADR-0090). Rôle « vendeur » et
 * boutique active. Aucune donnée de client. Jamais mis en cache. Documentation : vendors.openapi.ts.
 */
@Controller("vendors/dashboard")
@Authorize("vendor")
@AccountRateLimit(30)
export class VendorDashboardController {
  constructor(private readonly dashboard: VendorDashboardService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  async get(@CurrentSession() session: AuthenticatedSession): Promise<VendorDashboard> {
    const { activity, products, followers } = await withVendorsErrors(() =>
      this.dashboard.get(session.account.id),
    );
    const { byStatus } = products;
    return {
      orders: {
        toProcess: activity.toProcess,
        nextDueAt: activity.nextDueAt?.toISOString() ?? null,
      },
      sales: activity.sales,
      products: {
        draft: byStatus.DRAFT ?? 0,
        pending: byStatus.PENDING ?? 0,
        published: byStatus.PUBLISHED ?? 0,
        rejected: byStatus.REJECTED ?? 0,
        archived: byStatus.ARCHIVED ?? 0,
        lowStock: products.lowStock,
        outOfStock: products.outOfStock,
      },
      followers,
    };
  }
}
