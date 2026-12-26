import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { TransactionContext } from "../../../database/transaction-context.js";
import type {
  DueFollower,
  FollowedShop,
  FollowRepository,
  ShopNewsLog,
} from "../application/ports.js";

/** Une publication validée en base juste après la lecture (transaction de 10 s au plus) reste à annoncer. */
const LATE_COMMIT_MS = 2 * 60_000;
const newsLimit = (now: Date) => new Date(now.getTime() - LATE_COMMIT_MS);

/** Boutiques suivies et nouveautés (schéma `vendors`, S9-T17). */
@Injectable()
export class PrismaFollowRepository implements FollowRepository, ShopNewsLog {
  constructor(private readonly tx: TransactionContext) {}

  async lockFollower(accountId: string, now: Date): Promise<number> {
    // La mise à jour sans changement verrouille la ligne : la limite tient même avec deux clics en même temps
    await this.tx.db.$executeRaw`
      INSERT INTO vendors.followers (account_id, unsubscribe_token, news_until, created_at)
      VALUES (${accountId}::uuid, ${randomUUID()}::uuid, ${now}, ${now})
      ON CONFLICT (account_id) DO UPDATE SET emails = followers.emails`;
    return this.tx.db.shopFollow.count({ where: { accountId } });
  }

  async add(accountId: string, shopId: string, now: Date): Promise<void> {
    await this.tx.db.shopFollow.createMany({
      data: [{ accountId, shopId, createdAt: now }],
      skipDuplicates: true,
    });
  }

  async remove(accountId: string, shopId: string): Promise<void> {
    await this.tx.db.shopFollow.deleteMany({ where: { accountId, shopId } });
  }

  async isFollowing(accountId: string, slug: string): Promise<boolean> {
    const shop = await this.tx.db.shop.findUnique({ where: { slug }, select: { id: true } });
    if (!shop) return false;
    return (await this.tx.db.shopFollow.count({ where: { accountId, shopId: shop.id } })) > 0;
  }

  async list(accountId: string): Promise<FollowedShop[]> {
    const follows = await this.tx.db.shopFollow.findMany({
      where: { accountId },
      orderBy: [{ createdAt: "desc" }, { shopId: "asc" }],
    });
    const shops = await this.tx.db.shop.findMany({
      where: { id: { in: follows.map((f) => f.shopId) }, status: "ACTIVE" },
      select: {
        id: true,
        slug: true,
        name: true,
        city: true,
        neighborhood: true,
        kind: true,
        images: { where: { kind: "LOGO", live: true }, select: { sha256: true } },
      },
    });
    const byId = new Map(shops.map((shop) => [shop.id, shop]));
    return follows.flatMap(({ shopId, createdAt }) => {
      const shop = byId.get(shopId);
      if (!shop) return [];
      const { slug, name, city, neighborhood, kind, images } = shop;
      return {
        slug,
        name,
        city,
        neighborhood,
        official: kind === "KEMDIA",
        logoSha256: images[0]?.sha256 ?? null,
        followedAt: createdAt,
      };
    });
  }

  async emailsOf(accountId: string): Promise<boolean> {
    const row = await this.tx.db.follower.findUnique({
      where: { accountId },
      select: { emails: true },
    });
    return row?.emails ?? true;
  }

  async setEmails(accountId: string, emails: boolean, now: Date): Promise<void> {
    await this.tx.db.follower.updateMany({
      where: { accountId, emails: !emails },
      data: { emails, ...(emails ? { newsUntil: now } : {}) },
    });
  }

  async stopByToken(token: string): Promise<boolean> {
    const { count } = await this.tx.db.follower.updateMany({
      where: { unsubscribeToken: token },
      data: { emails: false },
    });
    return count > 0;
  }

  countOf(shopId: string): Promise<number> {
    return this.tx.db.shopFollow.count({ where: { shopId } });
  }

  async published(shopId: string, productId: string, now: Date): Promise<void> {
    await this.tx.db.shopNews.createMany({
      data: [{ shopId, productId, publishedAt: now }],
      skipDuplicates: true,
    });
  }

  due(query: { lastEmailBefore: Date; newsBefore: Date; limit: number }): Promise<DueFollower[]> {
    return this.tx.db.$queryRaw<DueFollower[]>`
      SELECT fo.account_id::text AS "accountId", fo.unsubscribe_token::text AS "unsubscribeToken",
             fo.news_until AS "newsUntil", fo.last_email_at AS "lastEmailAt"
      FROM vendors.followers fo
      WHERE fo.emails
        AND (fo.last_email_at IS NULL OR fo.last_email_at <= ${query.lastEmailBefore})
        AND EXISTS (
          SELECT 1 FROM vendors.shop_follows f
          JOIN vendors.shop_news n ON n.shop_id = f.shop_id
          WHERE f.account_id = fo.account_id
            AND n.published_at > GREATEST(f.created_at, fo.news_until)
            AND n.published_at <= ${query.newsBefore}
        )
      ORDER BY fo.last_email_at NULLS FIRST, fo.account_id
      LIMIT ${query.limit}`;
  }

  emailedSince(since: Date): Promise<number> {
    return this.tx.db.follower.count({ where: { lastEmailAt: { gt: since } } });
  }

  async claim(follower: DueFollower, now: Date): Promise<boolean> {
    const { count } = await this.tx.db.follower.updateMany({
      where: {
        accountId: follower.accountId,
        emails: true,
        lastEmailAt: follower.lastEmailAt,
        newsUntil: follower.newsUntil,
      },
      data: { lastEmailAt: now, newsUntil: newsLimit(now) },
    });
    return count > 0;
  }

  async release(follower: DueFollower, now: Date, seen: boolean): Promise<void> {
    await this.tx.db.follower.updateMany({
      where: { accountId: follower.accountId, lastEmailAt: now },
      data: {
        lastEmailAt: follower.lastEmailAt,
        ...(seen ? {} : { newsUntil: follower.newsUntil }),
      },
    });
  }

  async newsFor(follower: DueFollower, now: Date, limit: number): Promise<string[]> {
    const rows = await this.tx.db.$queryRaw<{ id: string }[]>`
      SELECT n.product_id::text AS id
      FROM vendors.shop_follows f
      JOIN vendors.shop_news n ON n.shop_id = f.shop_id
      WHERE f.account_id = ${follower.accountId}::uuid
        AND n.published_at > GREATEST(f.created_at, ${follower.newsUntil}::timestamptz)
        AND n.published_at <= ${newsLimit(now)}
      ORDER BY n.published_at DESC, n.product_id
      LIMIT ${limit}`;
    return rows.map((row) => row.id);
  }
}
