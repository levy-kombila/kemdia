import { Injectable } from "@nestjs/common";
import { KEMDIA_SHOP_ID } from "@kemdia/contracts/constants";
import { TransactionContext } from "../../../database/transaction-context.js";
import { CatalogError } from "../domain/catalog-error.js";

/**
 * Retire tout ce qu'une boutique a dans le catalogue (S9-T20, ADR-0083), dans la transaction du module vendors.
 *
 * - Fiche vendue par elle seule : effacée, avec ses déclinaisons, ses photos et ses anciens doublons.
 * - Fiche vendue AUSSI par une autre boutique : gardée. Si ses photos sont rangées avec l'offre de la boutique fermée
 *   (elle a créé la fiche ; une photo ne change jamais de produit), cette offre devient un GARDE-PHOTOS : archivée,
 *   une seule variante sans stock (un produit en a toujours une), et sans boutique. On le reconnaît à `shop_id = id` : son propre identifiant ne peut
 *   être celui d'aucune boutique, et deux garde-photos ne se gênent jamais sur une même fiche (fusion).
 */
@Injectable()
export class CatalogShopRemoval {
  constructor(private readonly tx: TransactionContext) {}

  async deleteShop(
    shopId: string,
  ): Promise<{ products: number; sharedListings: number; removedListings: string[] }> {
    if (!this.tx.active) throw new Error("suppression d'une boutique hors transaction");
    if (shopId === KEMDIA_SHOP_ID) throw new Error("la boutique Kemdia ne se supprime pas");
    const db = this.tx.db;
    // Fiches PUIS produits, dans l'ordre des identifiants : même ordre que la suspension et les offres. Une nouvelle
    // offre sur une de ces fiches attend la fin ; une commande en cours (produit verrouillé en partage) finit d'abord.
    const listings = await db.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "catalog"."listings"
      WHERE "id" IN (SELECT "listing_id" FROM "catalog"."products" WHERE "shop_id" = ${shopId}::uuid)
      ORDER BY "id" FOR UPDATE`;
    const products = await db.$queryRaw<{ id: string; listing_id: string }[]>`
      SELECT "id", "listing_id" FROM "catalog"."products"
      WHERE "shop_id" = ${shopId}::uuid ORDER BY "id" FOR UPDATE`;
    const listingIds = listings.map((row) => row.id);
    if (products.some((product) => !listingIds.includes(product.listing_id))) {
      // Fiche fusionnée entre les deux lectures
      throw new CatalogError("PRODUIT_MODIFIE", "ses produits viennent de changer : réessayez");
    }

    const others = await db.product.findMany({
      where: {
        listingId: { in: listingIds },
        shopId: { not: shopId },
        NOT: { shopId: { equals: db.product.fields.id } },
      },
      select: { listingId: true },
    });
    const shared = new Set(others.map((offer) => offer.listingId));
    const alone = listingIds.filter((id) => !shared.has(id));

    // Offre qui porte les photos d'une fiche gardée : même identifiant que la fiche (S7.5-T02)
    const keepers = products
      .filter((product) => product.id === product.listing_id && shared.has(product.listing_id))
      .map((product) => product.id);
    await db.$executeRaw`
      DELETE FROM "catalog"."product_variants" v
      WHERE v."product_id" = ANY(${keepers}::uuid[])
        AND v."id" <> (SELECT w."id" FROM "catalog"."product_variants" w
                       WHERE w."product_id" = v."product_id" ORDER BY w."id" LIMIT 1)`;
    await db.productVariant.updateMany({
      where: { productId: { in: keepers } },
      data: { stock: 0, isActive: true },
    });
    await db.$executeRaw`
      UPDATE "catalog"."products"
      SET "shop_id" = "id", "status" = 'ARCHIVED', "shop_suspended" = false, "submitted_at" = NULL,
          "moderation_reason" = NULL, "reviewed_by" = NULL, "reviewed_at" = NULL, "import_reference" = NULL
      WHERE "id" = ANY(${keepers}::uuid[])`;

    // Ses autres offres, et tout ce qui reste sur les fiches sans autre vendeur (garde-photos d'avant compris)
    const removed = { OR: [{ shopId }, { listingId: { in: alone } }] };
    await db.productImage.deleteMany({ where: { product: removed } });
    await db.product.deleteMany({ where: removed });

    // Fiches sans vendeur, et les doublons fusionnés dedans (leur adresse n'a plus de fiche où mener)
    const gone = await db.$queryRaw<{ id: string }[]>`
      WITH RECURSIVE gone AS (
        SELECT "id" FROM "catalog"."listings" WHERE "id" = ANY(${alone}::uuid[])
        UNION
        SELECT l."id" FROM "catalog"."listings" l JOIN gone ON l."merged_into_id" = gone."id"
      )
      SELECT "id" FROM gone`;
    const goneIds = gone.map((row) => row.id);
    await db.listing.updateMany({ where: { id: { in: goneIds } }, data: { mergedIntoId: null } });
    await db.listing.deleteMany({ where: { id: { in: goneIds } } });

    // Ce qui reste d'elle ailleurs : ses propositions de correction, les fiches gardées qu'elle avait créées
    await db.listingCorrection.deleteMany({ where: { shopId } });
    await db.listing.updateMany({
      where: { createdByShopId: shopId },
      data: { createdByShopId: KEMDIA_SHOP_ID },
    });
    await db.seller.deleteMany({ where: { shopId } });
    return { products: products.length, sharedListings: shared.size, removedListings: goneIds };
  }
}
