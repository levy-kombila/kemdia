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
  Put,
  Req,
  Res,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import {
  BannerIdParamsSchema,
  BannerImageParamsSchema,
  BannerRequestSchema,
  type AdminBanner,
  type AdminBannerList,
  type BannerList,
  type BannerRequest,
} from "@kemdia/contracts";
import { auditContextOf } from "../../audit/index.js";
import {
  AccountRateLimit,
  Authorize,
  CurrentSession,
  type AuthenticatedSession,
} from "../../identity/index.js";
import { BannerService } from "../application/banner.service.js";
import { invalidImage, stateOf, type Banner, type ImageSize } from "../domain/banner.js";
import { withBannerErrors } from "./banner-http-errors.js";

/** 60 s, puis 5 min de copie ancienne : une publicité retirée disparaît en 6 minutes au plus. */
const CACHE_PUBLIC = "public, max-age=60, stale-while-revalidate=300";

const present = ({ createdAt, updatedAt, ...banner }: Banner): AdminBanner => ({
  ...banner,
  state: stateOf(banner, new Date()),
  createdAt: createdAt.toISOString(),
  updatedAt: updatedAt.toISOString(),
});

function sendImage(
  res: Response,
  { etag, bytes }: { etag: string; bytes: Uint8Array | null },
  cache: string,
): void {
  res.setHeader("Cache-Control", cache);
  res.setHeader("ETag", etag);
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (!bytes) {
    res.status(HttpStatus.NOT_MODIFIED).end();
    return;
  }
  res.setHeader("Content-Type", "image/webp");
  res.setHeader("Content-Length", String(bytes.byteLength));
  res.status(HttpStatus.OK).end(Buffer.from(bytes));
}

/** Publicités du moment (`/api/v1/banners`, S9-T07) : public. */
@Controller("banners")
export class BannerController {
  constructor(private readonly banners: BannerService) {}

  @Get()
  @Header("Cache-Control", CACHE_PUBLIC)
  async list(): Promise<BannerList> {
    const items = await this.banners.visible();
    return {
      items: items.map(
        ({ id, title, subtitle, buttonLabel, link, theme, endsOn, imageVersion }) => ({
          id,
          title,
          subtitle,
          buttonLabel,
          link,
          theme,
          endsOn,
          imageVersion,
        }),
      ),
    };
  }

  /** Image d'une publicité EN LIGNE ; brouillon, programmée, terminée ou inconnue : même 404. */
  @Get(":bannerId/image/:size")
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 300, ttl: 60_000 } })
  async image(
    @Param({ schema: BannerImageParamsSchema }) params: { bannerId: string; size: ImageSize },
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const image = await withBannerErrors(() =>
      this.banners.image(params.bannerId, params.size, false, req.headers["if-none-match"]),
    );
    sendImage(res, image, CACHE_PUBLIC);
  }
}

/** Gestion des publicités (`/api/v1/admin/banners`) : équipe Catalogue, avec la double authentification. */
@Controller("admin/banners")
@Authorize("catalog", { secondFactor: true })
export class AdminBannerController {
  constructor(private readonly banners: BannerService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  async list(): Promise<AdminBannerList> {
    return { items: (await this.banners.list()).map(present) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Header("Cache-Control", "no-store")
  async create(
    @CurrentSession() session: AuthenticatedSession,
    @Body({ schema: BannerRequestSchema }) body: BannerRequest,
    @Req() req: Request,
  ): Promise<AdminBanner> {
    return present(
      await withBannerErrors(async () =>
        this.banners.create(session.account.id, body, auditContextOf(req)),
      ),
    );
  }

  @Put(":bannerId")
  @Header("Cache-Control", "no-store")
  async update(
    @CurrentSession() session: AuthenticatedSession,
    @Param({ schema: BannerIdParamsSchema }) params: { bannerId: string },
    @Body({ schema: BannerRequestSchema }) body: BannerRequest,
    @Req() req: Request,
  ): Promise<AdminBanner> {
    return present(
      await withBannerErrors(async () =>
        this.banners.update(session.account.id, params.bannerId, body, auditContextOf(req)),
      ),
    );
  }

  @Delete(":bannerId")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control", "no-store")
  async remove(
    @CurrentSession() session: AuthenticatedSession,
    @Param({ schema: BannerIdParamsSchema }) params: { bannerId: string },
    @Req() req: Request,
  ): Promise<void> {
    await withBannerErrors(() =>
      this.banners.remove(session.account.id, params.bannerId, auditContextOf(req)),
    );
  }

  /** Image (corps = le fichier, lu en binaire : voir `isImageUpload`). Réencodage coûteux : 10 par minute. */
  @Post(":bannerId/image")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  @AccountRateLimit(10)
  async setImage(
    @CurrentSession() session: AuthenticatedSession,
    @Param({ schema: BannerIdParamsSchema }) params: { bannerId: string },
    @Req() req: Request,
  ): Promise<AdminBanner> {
    return present(
      await withBannerErrors(async () => {
        const body: unknown = req.body;
        if (!Buffer.isBuffer(body) || body.length === 0)
          throw invalidImage("envoyez le fichier de l'image lui-même, en JPEG, PNG ou WebP");
        return this.banners.setImage(
          session.account.id,
          params.bannerId,
          new Uint8Array(body.buffer, body.byteOffset, body.byteLength),
          auditContextOf(req),
        );
      }),
    );
  }

  @Delete(":bannerId/image")
  @Header("Cache-Control", "no-store")
  async removeImage(
    @CurrentSession() session: AuthenticatedSession,
    @Param({ schema: BannerIdParamsSchema }) params: { bannerId: string },
    @Req() req: Request,
  ): Promise<AdminBanner> {
    return present(
      await withBannerErrors(() =>
        this.banners.removeImage(session.account.id, params.bannerId, auditContextOf(req)),
      ),
    );
  }

  /** Aperçu pour l'équipe, brouillons compris. */
  @Get(":bannerId/image/:size")
  @Header("Cache-Control", "no-store")
  async image(
    @Param({ schema: BannerImageParamsSchema }) params: { bannerId: string; size: ImageSize },
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const image = await withBannerErrors(() =>
      this.banners.image(params.bannerId, params.size, true, req.headers["if-none-match"]),
    );
    sendImage(res, image, "private, no-store");
  }
}
