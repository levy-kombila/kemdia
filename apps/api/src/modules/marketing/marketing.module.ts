import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/index.js";
import { IdentityModule } from "../identity/index.js";
import { BannerService } from "./application/banner.service.js";
import { BANNER_IMAGES, BANNER_REPOSITORY, MARKETING_TRANSACTION } from "./application/ports.js";
import { MarketingTransactionRunner } from "./infrastructure/marketing-transaction.js";
import { PrismaBannerRepository } from "./infrastructure/prisma-banner.repository.js";
import { SharpBannerProcessor } from "./infrastructure/sharp-banner-processor.js";
import { AdminBannerController, BannerController } from "./interface/banner.controller.js";

/** Publicités de l'accueil (S9-T07, ADR-0070). Aucune donnée personnelle. */
@Module({
  imports: [IdentityModule, AuditModule],
  controllers: [BannerController, AdminBannerController],
  providers: [
    BannerService,
    { provide: BANNER_REPOSITORY, useClass: PrismaBannerRepository },
    { provide: BANNER_IMAGES, useClass: SharpBannerProcessor },
    { provide: MARKETING_TRANSACTION, useClass: MarketingTransactionRunner },
  ],
})
export class MarketingModule {}
