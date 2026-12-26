import { Inject, Injectable } from "@nestjs/common";
import { MAX_FOLLOWED_SHOPS } from "@kemdia/contracts/constants";
import { IdentityPersonalData } from "../../identity/index.js";
import { VendorsError } from "../domain/vendors-error.js";
import {
  FOLLOW_REPOSITORY,
  SHOP_REPOSITORY,
  VENDORS_TRANSACTION,
  type FollowedShop,
  type FollowRepository,
  type ShopRepository,
  type VendorsTransaction,
} from "./ports.js";

export interface FollowedShopList {
  emails: boolean;
  items: FollowedShop[];
}

const notFound = () => new VendorsError("BOUTIQUE_INTROUVABLE", "boutique introuvable");

/** Suivre une boutique (S9-T17, ADR-0080) : le client reçoit ses nouveautés, un e-mail par semaine au plus. */
@Injectable()
export class ShopFollowService {
  /** Horloge (remplaçable dans les tests). */
  clock: () => Date = () => new Date();

  constructor(
    @Inject(FOLLOW_REPOSITORY) private readonly follows: FollowRepository,
    @Inject(SHOP_REPOSITORY)
    private readonly shops: Pick<ShopRepository, "findBySlug" | "findByOwner">,
    @Inject(VENDORS_TRANSACTION) private readonly tx: VendorsTransaction,
    @Inject(IdentityPersonalData) private readonly accounts: Pick<IdentityPersonalData, "lock">,
  ) {}

  async status(accountId: string, slug: string): Promise<{ following: boolean; emails: boolean }> {
    return {
      following: await this.follows.isFollowing(accountId, slug),
      emails: await this.follows.emailsOf(accountId),
    };
  }

  async list(accountId: string): Promise<FollowedShopList> {
    return {
      emails: await this.follows.emailsOf(accountId),
      items: await this.follows.list(accountId),
    };
  }

  async follow(accountId: string, slug: string): Promise<void> {
    const shop = await this.shops.findBySlug(slug);
    // La boutique officielle n'a pas d'annonce de nouveautés : elle ne se suit pas
    if (shop?.status !== "active" || shop.kind === "kemdia") throw notFound();
    if (await this.follows.isFollowing(accountId, slug)) return;
    const now = this.clock();
    await this.tx.run(async () => {
      // Compte d'abord, comme son effacement : un compte supprimé au même instant ne laisse pas de suivi
      if (!(await this.accounts.lock(accountId))) throw notFound();
      if ((await this.follows.lockFollower(accountId, now)) >= MAX_FOLLOWED_SHOPS)
        throw new VendorsError(
          "TROP_DE_BOUTIQUES_SUIVIES",
          `${MAX_FOLLOWED_SHOPS} boutiques suivies au plus : retirez-en une`,
        );
      await this.follows.add(accountId, shop.id, now);
    });
  }

  /** Possible aussi pour une boutique suspendue entre-temps. */
  async unfollow(accountId: string, slug: string): Promise<void> {
    const shop = await this.shops.findBySlug(slug);
    if (!shop) throw notFound();
    await this.follows.remove(accountId, shop.id);
  }

  async setEmails(accountId: string, emails: boolean): Promise<FollowedShopList> {
    await this.follows.setEmails(accountId, emails, this.clock());
    return this.list(accountId);
  }

  async unsubscribe(token: string): Promise<void> {
    if (!(await this.follows.stopByToken(token)))
      throw new VendorsError("LIEN_ARRET_INVALIDE", "ce lien n'est plus valable");
  }

  /** Nombre seulement : le vendeur ne sait jamais qui le suit. */
  async followersOf(ownerId: string): Promise<number> {
    const shop = await this.shops.findByOwner(ownerId);
    if (!shop) throw notFound();
    return this.follows.countOf(shop.id);
  }
}
