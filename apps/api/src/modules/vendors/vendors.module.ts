import { Module } from "@nestjs/common";
import { randomBytes, randomUUID } from "node:crypto";
import { APP_CONFIG } from "../../config/config.module.js";
import type { AppConfig } from "../../config/env.js";
import { createMailTransport } from "../../mail/mail-transport.factory.js";
import { AuditModule } from "../audit/index.js";
import {
  CatalogModule,
  CatalogShopRemoval,
  VendorCatalog,
  VisibleOffers,
} from "../catalog/index.js";
import { IdentityModule } from "../identity/index.js";
import { OrdersModule, OrdersPurchases } from "../orders/index.js";
import { ReviewsListingMerge, ReviewsModule } from "../reviews/index.js";
import { Logger } from "@nestjs/common";
import { KycService } from "./application/kyc.service.js";
import { AesKycBox } from "./infrastructure/kyc-box.js";
import { SharpKycImageProcessor } from "./infrastructure/kyc-image-processor.js";
import { KycPurgeScheduler } from "./infrastructure/kyc-purge.js";
import { PrismaKycRepository } from "./infrastructure/prisma-kyc.repository.js";
import { AdminKycController, VendorKycController } from "./interface/kyc.controller.js";
import {
  KYC_BOX,
  KYC_IMAGE_PROCESSOR,
  KYC_REPOSITORY,
  LISTING_REVIEWS,
  SHOP_IMAGE_PROCESSOR,
  SHOP_IMAGE_REPOSITORY,
  SHOP_CATALOG,
  SHOP_LISTING,
  SHOP_ORDERS,
  SHOP_REPOSITORY,
  FOLLOW_MAILER,
  FOLLOW_REPOSITORY,
  NEWS_CATALOG,
  SHOP_NEWS,
  VENDOR_NOTICE_MAILER,
  VENDOR_NOTICE_OUTBOX,
  VENDOR_ORDER_MAILER,
  VENDORS_RANDOM,
  VENDORS_TRANSACTION,
} from "./application/ports.js";
import { FollowNotifier } from "./application/follow-notifier.service.js";
import { ShopFollowService } from "./application/shop-follow.service.js";
import { FollowNewsScheduler } from "./infrastructure/follow-emails.js";
import { MailFollowMailer } from "./infrastructure/follow-mailer.js";
import { PrismaFollowRepository } from "./infrastructure/prisma-follow.repository.js";
import {
  ShopFollowController,
  ShopFollowerController,
} from "./interface/shop-follow.controller.js";
import { VendorNotifier } from "./application/vendor-notifier.service.js";
import { VendorNoticeScheduler } from "./infrastructure/vendor-notice-emails.js";
import { PrismaVendorNotices } from "./infrastructure/prisma-vendor-notices.js";
import { MailVendorNoticeMailer } from "./infrastructure/vendor-notice-mailer.js";
import { VendorOrderNotifier } from "./application/vendor-order-notifier.service.js";
import { VendorOrderService } from "./application/vendor-order.service.js";
import { VendorOrderEmailScheduler } from "./infrastructure/vendor-order-emails.js";
import { MailVendorOrderMailer } from "./infrastructure/vendor-order-mailer.js";
import { VendorDashboardService } from "./application/vendor-dashboard.service.js";
import { VendorDashboardController } from "./interface/vendor-dashboard.controller.js";
import { VendorOrderController } from "./interface/vendor-order.controller.js";
import { ProductModerationService } from "./application/product-moderation.service.js";
import { ListingAdminService } from "./application/listing-admin.service.js";
import { VendorProductService } from "./application/vendor-product.service.js";
import { ShopClosureService } from "./application/shop-closure.service.js";
import { ShopService } from "./application/shop.service.js";
import { PrismaShopRepository } from "./infrastructure/prisma-shop.repository.js";
import { VendorsTransactionRunner } from "./infrastructure/vendors-transaction.js";
import {
  AdminShopClosureController,
  AdminShopController,
} from "./interface/admin-shop.controller.js";
import { ModerationController } from "./interface/moderation.controller.js";
import {
  ListingAdminController,
  VendorCorrectionController,
  VendorListingController,
} from "./interface/listing.controller.js";
import { ModerationImageController } from "./interface/moderation-image.controller.js";
import { VendorProductImageController } from "./interface/vendor-product-image.controller.js";
import { VendorProductController } from "./interface/vendor-product.controller.js";
import { ShopController } from "./interface/shop.controller.js";
import { ShopImageService } from "./application/shop-image.service.js";
import { PrismaShopImageRepository } from "./infrastructure/prisma-shop-image.repository.js";
import { SharpShopImageProcessor } from "./infrastructure/sharp-shop-image-processor.js";
import {
  AdminShopImageController,
  PublicShopImageController,
  VendorShopImageController,
} from "./interface/shop-image.controller.js";
import { VendorsPersonalData } from "./infrastructure/vendors-personal-data.js";
import { CatalogImportService } from "./application/catalog-import.service.js";
import { CatalogImportController } from "./interface/catalog-import.controller.js";

const SLUG_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

/**
 * Module vendors (ADR-0006) : boutiques des vendeurs (S6-T01, ADR-0032) - demande d'ouverture, examen par
 * l'administration, rôle vendeur accordé ou retiré par le module identity (`RoleService`) dans la même transaction ;
 * produits des vendeurs et modération (S6-T02, ADR-0033) par le port public `VendorCatalog` du module catalog ;
 * commandes des vendeurs (S6-T07, ADR-0038) par le port public `VendorOrders` du module orders ; vérification des
 * vendeurs, KYC (S6-T08, ADR-0039), chiffrée par la clé KYC_ENCRYPTION_KEY.
 */
@Module({
  imports: [IdentityModule, AuditModule, CatalogModule, OrdersModule, ReviewsModule],
  controllers: [
    // Import du vrai catalogue (S8-T03, ADR-0058)
    CatalogImportController,
    ShopController,
    AdminShopController,
    AdminShopClosureController,
    // Logo et couverture (S9-T12, ADR-0075)
    VendorShopImageController,
    AdminShopImageController,
    PublicShopImageController,
    // Boutiques suivies (S9-T17, ADR-0080)
    ShopFollowController,
    ShopFollowerController,
    VendorProductController,
    ModerationController,
    // Fiches communes et offres (S7.5-T02)
    VendorListingController,
    ListingAdminController,
    VendorCorrectionController,
    VendorProductImageController,
    ModerationImageController,
    VendorOrderController,
    // Tableau de bord (S9-T03, ADR-0090)
    VendorDashboardController,
    VendorKycController,
    AdminKycController,
  ],
  providers: [
    // Données personnelles (S7-T08) : copie, effacement - utilisé par le module privacy
    VendorsPersonalData,
    ShopService,
    // Fermeture définitive (S9-T20, ADR-0083)
    ShopClosureService,
    { provide: SHOP_CATALOG, useExisting: CatalogShopRemoval },
    { provide: SHOP_ORDERS, useExisting: OrdersPurchases },
    ShopImageService,
    { provide: SHOP_IMAGE_REPOSITORY, useClass: PrismaShopImageRepository },
    { provide: SHOP_IMAGE_PROCESSOR, useClass: SharpShopImageProcessor },
    VendorProductService,
    CatalogImportService,
    ProductModerationService,
    ListingAdminService,
    // Fusion de fiches : les avis suivent (S8-T01)
    { provide: LISTING_REVIEWS, useExisting: ReviewsListingMerge },
    // Commandes des vendeurs (S6-T07) : décisions, e-mail « nouvelle commande »
    VendorOrderService,
    VendorOrderNotifier,
    VendorDashboardService,
    // Boutiques suivies et nouveautés (S9-T17, ADR-0080)
    ShopFollowService,
    FollowNotifier,
    FollowNewsScheduler,
    PrismaFollowRepository,
    { provide: FOLLOW_REPOSITORY, useExisting: PrismaFollowRepository },
    { provide: SHOP_NEWS, useExisting: PrismaFollowRepository },
    { provide: NEWS_CATALOG, useExisting: VisibleOffers },
    {
      provide: FOLLOW_MAILER,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) =>
        new MailFollowMailer(
          createMailTransport(config),
          config.PUBLIC_SITE_URL ? new URL(config.PUBLIC_SITE_URL).origin : null,
        ),
    },
    // Avis des décisions de l'équipe (S9-T15, ADR-0078)
    VendorNotifier,
    VendorNoticeScheduler,
    PrismaVendorNotices,
    { provide: VENDOR_NOTICE_OUTBOX, useExisting: PrismaVendorNotices },
    {
      provide: VENDOR_NOTICE_MAILER,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) =>
        new MailVendorNoticeMailer(
          createMailTransport(config),
          config.PUBLIC_SITE_URL ? new URL(config.PUBLIC_SITE_URL).origin : null,
        ),
    },
    VendorOrderEmailScheduler,
    KycService,
    KycPurgeScheduler,
    { provide: KYC_REPOSITORY, useClass: PrismaKycRepository },
    { provide: KYC_IMAGE_PROCESSOR, useClass: SharpKycImageProcessor },
    {
      provide: KYC_BOX,
      inject: [APP_CONFIG],
      useFactory: (c: AppConfig) => {
        const box = new AesKycBox(c);
        const logger = new Logger("Vérification des vendeurs");
        if (box.usesDevelopmentKey && c.NODE_ENV !== "test") {
          logger.warn(
            "clé de développement (publique) : KYC_ENCRYPTION_KEY absente - poste local seulement",
          );
        } else if (!box.available) {
          logger.warn("KYC_ENCRYPTION_KEY absente : vérification des vendeurs indisponible");
        }
        return box;
      },
    },
    {
      provide: VENDOR_ORDER_MAILER,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => new MailVendorOrderMailer(createMailTransport(config)),
    },
    // Suspension d'une boutique : ses produits sont cachés dans le catalogue (S6-T02)
    { provide: SHOP_LISTING, useExisting: VendorCatalog },
    { provide: SHOP_REPOSITORY, useClass: PrismaShopRepository },
    { provide: VENDORS_TRANSACTION, useClass: VendorsTransactionRunner },
    {
      provide: VENDORS_RANDOM,
      useValue: {
        uuid: () => randomUUID(),
        slugSuffix: () =>
          Array.from(randomBytes(4), (byte) => SLUG_ALPHABET[byte % SLUG_ALPHABET.length]).join(""),
      },
    },
  ],
  exports: [ShopService, VendorsPersonalData],
})
export class VendorsModule {}
