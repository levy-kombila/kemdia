import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import {
  AdminShopImageParamsSchema,
  MyShopImageParamsSchema,
  PublicShopImageParamsSchema,
  ShopImageDecisionSchema,
  ShopImageKindParamsSchema,
  type PendingShopImageList,
  type ShopImageDecision,
  type ShopImages,
} from "@kemdia/contracts";
import { auditContextOf } from "../../audit/index.js";
import { sendImage } from "../../catalog/index.js";
import {
  AccountRateLimit,
  Authorize,
  CurrentSession,
  SessionGuard,
  type AuthenticatedSession,
} from "../../identity/index.js";
import type { PendingShopImage } from "../application/ports.js";
import { ShopImageService } from "../application/shop-image.service.js";
import { versionOf, type ShopImageInfo, type ShopImageKind } from "../domain/shop-image.js";
import { VendorsError } from "../domain/vendors-error.js";
import { withVendorsErrors } from "./vendors-http-errors.js";

/** 60 s, puis 5 min de copie ancienne : une image retirée disparaît en 6 minutes au plus. */
const CACHE_PUBLIC = "public, max-age=60, stale-while-revalidate=300";
const CACHE_PRIVATE = "private, no-store";

function presentMine(images: readonly ShopImageInfo[]): ShopImages {
  const of = (kind: ShopImageKind) => {
    const live = images.find((i) => i.kind === kind && i.live);
    const draft = images.find((i) => i.kind === kind && !i.live);
    return {
      version: live ? versionOf(live.sha256) : null,
      draft: draft
        ? {
            version: versionOf(draft.sha256),
            reason: draft.reason,
            submittedAt: draft.submittedAt.toISOString(),
          }
        : null,
    };
  };
  return { logo: of("logo"), cover: of("cover") };
}

const presentPending = (images: readonly PendingShopImage[]): PendingShopImageList => ({
  items: images.map((i) => ({
    shopId: i.shopId,
    shopName: i.shopName,
    kind: i.kind,
    version: versionOf(i.sha256),
    submittedAt: i.submittedAt.toISOString(),
  })),
});

/** Logo et couverture de SA boutique (`/api/v1/vendors/shop/images`, S9-T12, ADR-0075). */
@Controller("vendors/shop/images")
@UseGuards(SessionGuard)
export class VendorShopImageController {
  constructor(private readonly images: ShopImageService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  async mine(@CurrentSession() session: AuthenticatedSession): Promise<ShopImages> {
    return presentMine(await withVendorsErrors(() => this.images.mine(session.account.id)));
  }

  /** Corps = le fichier, lu en binaire (voir `isImageUpload`). Réencodage coûteux : 10 par minute. */
  @Post(":kind")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  @AccountRateLimit(10)
  async propose(
    @CurrentSession() session: AuthenticatedSession,
    @Param({ schema: ShopImageKindParamsSchema }) params: { kind: ShopImageKind },
    @Req() req: Request,
  ): Promise<ShopImages> {
    return presentMine(
      await withVendorsErrors(async () => {
        const body: unknown = req.body;
        if (!Buffer.isBuffer(body) || body.length === 0)
          throw new VendorsError(
            "FORMAT_IMAGE_INVALIDE",
            "envoyez le fichier de l'image lui-même, en JPEG, PNG ou WebP",
          );
        return this.images.propose(
          session.account.id,
          params.kind,
          new Uint8Array(body.buffer, body.byteOffset, body.byteLength),
          auditContextOf(req),
        );
      }),
    );
  }

  @Delete(":kind")
  @Header("Cache-Control", "no-store")
  @AccountRateLimit(10)
  async remove(
    @CurrentSession() session: AuthenticatedSession,
    @Param({ schema: ShopImageKindParamsSchema }) params: { kind: ShopImageKind },
    @Req() req: Request,
  ): Promise<ShopImages> {
    return presentMine(
      await withVendorsErrors(() =>
        this.images.remove(session.account.id, params.kind, auditContextOf(req)),
      ),
    );
  }

  /** Aperçu pour le vendeur : `live` (publique) ou `draft` (proposée). */
  @Get(":kind/:slot")
  @Header("Cache-Control", "no-store")
  async image(
    @CurrentSession() session: AuthenticatedSession,
    @Param({ schema: MyShopImageParamsSchema })
    params: { kind: ShopImageKind; slot: "live" | "draft" },
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const image = await withVendorsErrors(() =>
      this.images.mineImage(session.account.id, params.kind, params.slot === "live"),
    );
    sendImage(req, res, image, "large", CACHE_PRIVATE);
  }
}

/** Examen par l'équipe Catalogue (`/api/v1/admin/shop-images`), avec la double authentification. */
@Controller("admin/shop-images")
@Authorize("catalog", { secondFactor: true })
export class AdminShopImageController {
  constructor(private readonly images: ShopImageService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  async pending(): Promise<PendingShopImageList> {
    return presentPending(await this.images.pending());
  }

  @Get(":shopId/:kind")
  @Header("Cache-Control", "no-store")
  async image(
    @Param({ schema: AdminShopImageParamsSchema }) params: { shopId: string; kind: ShopImageKind },
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const image = await withVendorsErrors(() =>
      this.images.pendingImage(params.shopId, params.kind),
    );
    sendImage(req, res, image, "large", CACHE_PRIVATE);
  }

  /** Valide (sans motif) ou refuse (avec un motif, montré au vendeur) la version vue. */
  @Post(":shopId/:kind/decision")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  @AccountRateLimit(30)
  async decide(
    @CurrentSession() session: AuthenticatedSession,
    @Param({ schema: AdminShopImageParamsSchema }) params: { shopId: string; kind: ShopImageKind },
    @Body({ schema: ShopImageDecisionSchema }) body: ShopImageDecision,
    @Req() req: Request,
  ): Promise<PendingShopImageList> {
    return presentPending(
      await withVendorsErrors(async () =>
        this.images.decide(
          session.account.id,
          params.shopId,
          params.kind,
          body.version,
          body.decision === "reject" ? body.reason : null,
          auditContextOf(req),
        ),
      ),
    );
  }
}

/** Images publiques (`/api/v1/shop-images/{adresse}/{sorte}`), appelées par le relais du site (`/images/s/…`). */
@Controller("shop-images")
export class PublicShopImageController {
  constructor(private readonly images: ShopImageService) {}

  @Get(":slug/:kind")
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 300, ttl: 60_000 } })
  async image(
    @Param({ schema: PublicShopImageParamsSchema }) params: { slug: string; kind: ShopImageKind },
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const image = await withVendorsErrors(() => this.images.publicImage(params.slug, params.kind));
    sendImage(req, res, image, "large", CACHE_PUBLIC);
  }
}
