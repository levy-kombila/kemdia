import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import {
  FollowSettingsRequestSchema,
  FollowUnsubscribeRequestSchema,
  ShopFollowParamsSchema,
  type FollowedShops,
  type FollowSettingsRequest,
  type FollowUnsubscribeRequest,
  type ShopFollowerCount,
  type ShopFollowStatus,
} from "@kemdia/contracts";
import {
  AccountRateLimit,
  CurrentSession,
  SessionGuard,
  type AuthenticatedSession,
} from "../../identity/index.js";
import { ShopFollowService, type FollowedShopList } from "../application/shop-follow.service.js";
import { versionOf } from "../domain/shop-image.js";
import { withVendorsErrors } from "./vendors-http-errors.js";

const present = ({ emails, items }: FollowedShopList): FollowedShops => ({
  emails,
  items: items.map(({ logoSha256, followedAt, ...shop }) => ({
    ...shop,
    logoVersion: logoSha256 ? versionOf(logoSha256) : null,
    followedAt: followedAt.toISOString(),
  })),
});

/** Boutiques suivies par le compte connecté (`/api/v1/shop-follows`, S9-T17, ADR-0080). Jamais mis en cache. */
@Controller("shop-follows")
export class ShopFollowController {
  constructor(private readonly follows: ShopFollowService) {}

  @Get()
  @UseGuards(SessionGuard)
  @Header("Cache-Control", "no-store")
  async list(@CurrentSession() session: AuthenticatedSession): Promise<FollowedShops> {
    return present(await this.follows.list(session.account.id));
  }

  @Patch()
  @UseGuards(SessionGuard)
  @AccountRateLimit(20)
  @Header("Cache-Control", "no-store")
  async settings(
    @CurrentSession() session: AuthenticatedSession,
    @Body({ schema: FollowSettingsRequestSchema }) body: FollowSettingsRequest,
  ): Promise<FollowedShops> {
    return present(await this.follows.setEmails(session.account.id, body.emails));
  }

  /** Lien d'un e-mail : sans session, le jeton ne permet que d'arrêter les e-mails. */
  @Post("unsubscribe")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Header("Cache-Control", "no-store")
  async unsubscribe(
    @Body({ schema: FollowUnsubscribeRequestSchema }) body: FollowUnsubscribeRequest,
  ): Promise<void> {
    await withVendorsErrors(() => this.follows.unsubscribe(body.token));
  }

  @Get(":slug")
  @UseGuards(SessionGuard)
  @Header("Cache-Control", "no-store")
  async status(
    @CurrentSession() session: AuthenticatedSession,
    @Param({ schema: ShopFollowParamsSchema }) params: { slug: string },
  ): Promise<ShopFollowStatus> {
    return this.follows.status(session.account.id, params.slug);
  }

  @Put(":slug")
  @UseGuards(SessionGuard)
  @AccountRateLimit(30)
  @Header("Cache-Control", "no-store")
  async follow(
    @CurrentSession() session: AuthenticatedSession,
    @Param({ schema: ShopFollowParamsSchema }) params: { slug: string },
  ): Promise<ShopFollowStatus> {
    await withVendorsErrors(() => this.follows.follow(session.account.id, params.slug));
    return this.follows.status(session.account.id, params.slug);
  }

  @Delete(":slug")
  @UseGuards(SessionGuard)
  @AccountRateLimit(30)
  @Header("Cache-Control", "no-store")
  async unfollow(
    @CurrentSession() session: AuthenticatedSession,
    @Param({ schema: ShopFollowParamsSchema }) params: { slug: string },
  ): Promise<ShopFollowStatus> {
    await withVendorsErrors(() => this.follows.unfollow(session.account.id, params.slug));
    return this.follows.status(session.account.id, params.slug);
  }
}

/** Nombre de clients qui suivent la boutique du vendeur (jamais leurs noms). */
@Controller("vendors/shop/followers")
@UseGuards(SessionGuard)
export class ShopFollowerController {
  constructor(private readonly follows: ShopFollowService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  async count(@CurrentSession() session: AuthenticatedSession): Promise<ShopFollowerCount> {
    return { count: await withVendorsErrors(() => this.follows.followersOf(session.account.id)) };
  }
}
