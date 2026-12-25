import { Injectable } from "@nestjs/common";
import { TransactionContext } from "../../../database/transaction-context.js";
import type { PendingShopImage, ShopImageRepository } from "../application/ports.js";
import type { ProcessedShopImage, ShopImageInfo, ShopImageKind } from "../domain/shop-image.js";

const TO_DB = { logo: "LOGO", cover: "COVER" } as const;
const FROM_DB = { LOGO: "logo", COVER: "cover" } as const;
/** Jamais les octets dans une liste. */
const INFO = { kind: true, live: true, sha256: true, reason: true, submittedAt: true } as const;

const keyOf = (shopId: string, kind: ShopImageKind, live: boolean) => ({
  shopId_kind_live: { shopId, kind: TO_DB[kind], live },
});

/** Logo et couverture des boutiques (schéma `vendors`, S9-T12). */
@Injectable()
export class PrismaShopImageRepository implements ShopImageRepository {
  constructor(private readonly tx: TransactionContext) {}

  async listOf(shopId: string): Promise<ShopImageInfo[]> {
    const rows = await this.tx.db.shopImage.findMany({ where: { shopId }, select: INFO });
    return rows.map((row) => ({ ...row, kind: FROM_DB[row.kind] }));
  }

  async propose(
    shopId: string,
    kind: ShopImageKind,
    image: ProcessedShopImage,
    now: Date,
  ): Promise<void> {
    const data = {
      image: Uint8Array.from(image.bytes),
      sha256: image.sha256,
      reason: null,
      submittedAt: now,
      reviewedBy: null,
      reviewedAt: null,
    };
    await this.tx.db.shopImage.upsert({
      where: keyOf(shopId, kind, false),
      create: { shopId, kind: TO_DB[kind], live: false, ...data },
      update: data,
    });
  }

  async publish(shopId: string, kind: ShopImageKind, by: string, now: Date): Promise<void> {
    await this.tx.db.shopImage.deleteMany({ where: { shopId, kind: TO_DB[kind], live: true } });
    await this.tx.db.shopImage.update({
      where: keyOf(shopId, kind, false),
      data: { live: true, reviewedBy: by, reviewedAt: now },
      select: { shopId: true },
    });
  }

  async reject(
    shopId: string,
    kind: ShopImageKind,
    by: string,
    reason: string,
    now: Date,
  ): Promise<void> {
    await this.tx.db.shopImage.update({
      where: keyOf(shopId, kind, false),
      data: { reason, reviewedBy: by, reviewedAt: now },
      select: { shopId: true },
    });
  }

  async remove(shopId: string, kind: ShopImageKind, draftOnly = false): Promise<number> {
    const { count } = await this.tx.db.shopImage.deleteMany({
      where: { shopId, kind: TO_DB[kind], ...(draftOnly ? { live: false } : {}) },
    });
    return count;
  }

  async pending(limit: number): Promise<PendingShopImage[]> {
    const rows = await this.tx.db.shopImage.findMany({
      where: { live: false, reason: null, shop: { status: "ACTIVE" } },
      select: { ...INFO, shopId: true, shop: { select: { name: true } } },
      orderBy: [{ submittedAt: "asc" }, { shopId: "asc" }, { kind: "asc" }],
      take: limit,
    });
    return rows.map(({ shop, ...row }) => ({
      ...row,
      kind: FROM_DB[row.kind],
      shopName: shop.name,
    }));
  }

  async read(
    shopId: string,
    kind: ShopImageKind,
    live: boolean,
  ): Promise<ProcessedShopImage | null> {
    const row = await this.tx.db.shopImage.findUnique({
      where: keyOf(shopId, kind, live),
      select: { image: true, sha256: true },
    });
    return row ? { bytes: new Uint8Array(row.image), sha256: row.sha256 } : null;
  }
}
