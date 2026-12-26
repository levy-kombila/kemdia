import { Injectable } from "@nestjs/common";
import { TransactionContext } from "../../../database/transaction-context.js";

/** Offres visibles sur le site en ce moment, dans l'ordre demandé (S9-T17) : mêmes règles que les pages publiques. */
@Injectable()
export class VisibleOffers {
  constructor(private readonly tx: TransactionContext) {}

  async visibleOffers(
    productIds: readonly string[],
  ): Promise<{ id: string; title: string; slug: string; price: number; shopName: string }[]> {
    if (!productIds.length) return [];
    return this.tx.db.$queryRaw`
      SELECT p."id"::text AS "id", l."title", l."slug", p."price", s."name" AS "shopName"
      FROM "catalog"."products" p
      JOIN "catalog"."listings" l ON l."id" = p."listing_id"
      JOIN "catalog"."sellers" s ON s."shop_id" = p."shop_id"
      WHERE p."id" = ANY(${[...productIds]}::uuid[])
        AND p."status" = 'PUBLISHED' AND NOT p."shop_suspended" AND s."active"
        AND l."status" = 'PUBLISHED' AND l."merged_into_id" IS NULL
      ORDER BY array_position(${[...productIds]}::uuid[], p."id")`;
  }
}
