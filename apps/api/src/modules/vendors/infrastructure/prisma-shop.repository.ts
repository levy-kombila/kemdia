import { Injectable } from "@nestjs/common";
import { TransactionContext } from "../../../database/transaction-context.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { ClosedShop, ShopCursor, ShopRepository } from "../application/ports.js";
import type { Shop, ShopKind, ShopStatus } from "../domain/shop.js";

type ShopRow = Prisma.ShopGetPayload<object>;
type DbStatus = ShopRow["status"];

const STATUS_FROM_DB: Record<DbStatus, ShopStatus> = {
  PENDING: "pending",
  ACTIVE: "active",
  REJECTED: "rejected",
  SUSPENDED: "suspended",
};
const STATUS_TO_DB: Record<ShopStatus, DbStatus> = {
  pending: "PENDING",
  active: "ACTIVE",
  rejected: "REJECTED",
  suspended: "SUSPENDED",
};

function toShop(row: ShopRow): Shop {
  return {
    id: row.id,
    kind: (row.kind === "KEMDIA" ? "kemdia" : "partner") satisfies ShopKind,
    ownerAccountId: row.ownerAccountId,
    name: row.name,
    nameKey: row.nameKey,
    slug: row.slug,
    city: row.city,
    neighborhood: row.neighborhood,
    landmark: row.landmark,
    latitude: row.latitude,
    longitude: row.longitude,
    contactPhone: row.contactPhone,
    description: row.description,
    status: STATUS_FROM_DB[row.status],
    statusReason: row.statusReason,
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt,
    submittedAt: row.submittedAt,
    createdAt: row.createdAt,
  };
}

/** Champs qu'une demande ou une décision peut changer (jamais l'identifiant, le type ni le propriétaire). */
function mutable(shop: Shop, now: Date) {
  return {
    name: shop.name,
    nameKey: shop.nameKey,
    slug: shop.slug,
    city: shop.city,
    neighborhood: shop.neighborhood,
    landmark: shop.landmark,
    latitude: shop.latitude,
    longitude: shop.longitude,
    contactPhone: shop.contactPhone,
    description: shop.description,
    status: STATUS_TO_DB[shop.status],
    statusReason: shop.statusReason,
    reviewedBy: shop.reviewedBy,
    reviewedAt: shop.reviewedAt,
    submittedAt: shop.submittedAt,
    updatedAt: now,
  };
}

function isUniqueViolation(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  const meta = (error as { meta?: { driverAdapterError?: { cause?: { originalCode?: unknown } } } })
    ?.meta;
  return code === "P2002" || meta?.driverAdapterError?.cause?.originalCode === "23505";
}

/**
 * Boutiques (schéma `vendors`, S6-T01). Les écritures rejoignent la transaction en cours : boutique, rôle vendeur et
 * journal d'audit sont écrits ensemble ou pas du tout. Les contraintes SQL de la migration doublent les règles du domaine.
 */
@Injectable()
export class PrismaShopRepository implements ShopRepository {
  constructor(private readonly tx: TransactionContext) {}

  async findById(id: string): Promise<Shop | null> {
    const row = await this.tx.db.shop.findUnique({ where: { id } });
    return row ? toShop(row) : null;
  }

  async findByOwner(accountId: string): Promise<Shop | null> {
    const row = await this.tx.db.shop.findUnique({ where: { ownerAccountId: accountId } });
    return row ? toShop(row) : null;
  }

  async tryLockCatalogImport(): Promise<boolean> {
    // Verrou consultatif propre à la transaction ; espace « vendors.catalog_import »
    const rows = await this.tx.db.$queryRaw<{ locked: boolean }[]>`
      SELECT pg_try_advisory_xact_lock(hashtext('vendors.catalog_import'), 0) AS locked`;
    return rows[0]?.locked === true;
  }

  async findBySlug(slug: string): Promise<Shop | null> {
    const row = await this.tx.db.shop.findUnique({ where: { slug } });
    return row ? toShop(row) : null;
  }

  async lockById(id: string): Promise<Shop | null> {
    const rows = await this.tx.db.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "vendors"."shops" WHERE "id" = ${id}::uuid FOR UPDATE`;
    return rows[0] ? this.findById(rows[0].id) : null;
  }

  async lockOwner(accountId: string): Promise<void> {
    // Verrou consultatif propre à la transaction, libéré à sa fin ; l'espace « vendors.shop_owner » évite de croiser
    // un autre verrou consultatif de l'application.
    await this.tx.db.$executeRaw`
      SELECT pg_advisory_xact_lock(hashtext('vendors.shop_owner'), hashtext(${accountId}))`;
  }

  async shareLockByOwner(accountId: string): Promise<Shop | null> {
    const rows = await this.tx.db.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "vendors"."shops" WHERE "owner_account_id" = ${accountId}::uuid FOR SHARE`;
    return rows[0] ? this.findById(rows[0].id) : null;
  }

  async isNameTaken(nameKey: string, exceptId?: string): Promise<boolean> {
    const row = await this.tx.db.shop.findUnique({ where: { nameKey }, select: { id: true } });
    return row !== null && row.id !== exceptId;
  }

  async isSlugTaken(slug: string, exceptId?: string): Promise<boolean> {
    const row = await this.tx.db.shop.findUnique({ where: { slug }, select: { id: true } });
    return row !== null && row.id !== exceptId;
  }

  async insert(shop: Shop, now: Date): Promise<boolean> {
    try {
      await this.tx.db.shop.create({
        data: {
          id: shop.id,
          kind: shop.kind === "kemdia" ? "KEMDIA" : "PARTNER",
          ownerAccountId: shop.ownerAccountId,
          createdAt: shop.createdAt,
          ...mutable(shop, now),
        },
      });
      return true;
    } catch (error) {
      if (isUniqueViolation(error)) return false;
      throw error;
    }
  }

  async update(shop: Shop, now: Date): Promise<boolean> {
    try {
      const { count } = await this.tx.db.shop.updateMany({
        where: { id: shop.id },
        data: mutable(shop, now),
      });
      return count === 1;
    } catch (error) {
      if (isUniqueViolation(error)) return false;
      throw error;
    }
  }

  async delete(shopId: string): Promise<void> {
    const db = this.tx.db;
    const where = { shopId };
    await db.kycDocument.deleteMany({ where });
    await db.kycFile.deleteMany({ where });
    await db.shopImage.deleteMany({ where });
    await db.vendorNotice.deleteMany({ where });
    await db.shopNews.deleteMany({ where });
    await db.shopFollow.deleteMany({ where });
    await db.shop.delete({ where: { id: shopId } });
  }

  async recordClosed(closed: ClosedShop): Promise<void> {
    await this.tx.db.closedShop.create({ data: closed });
  }

  async list(query: {
    status?: ShopStatus | undefined;
    limit: number;
    after?: ShopCursor | undefined;
  }): Promise<{ items: Shop[]; next: ShopCursor | null }> {
    const where: Prisma.ShopWhereInput = {
      ...(query.status ? { status: STATUS_TO_DB[query.status] } : {}),
      ...(query.after
        ? {
            OR: [
              { submittedAt: { gt: query.after.submittedAt } },
              { submittedAt: query.after.submittedAt, id: { gt: query.after.id } },
            ],
          }
        : {}),
    };
    const rows = await this.tx.db.shop.findMany({
      where,
      orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
      take: query.limit + 1,
    });
    const items = rows.slice(0, query.limit).map(toShop);
    const last = items.at(-1);
    return {
      items,
      next:
        rows.length > query.limit && last ? { submittedAt: last.submittedAt, id: last.id } : null,
    };
  }
}
