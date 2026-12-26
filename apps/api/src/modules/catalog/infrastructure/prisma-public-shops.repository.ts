import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../../database/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import type { Page, PublicShop, PublicShops, ShopSuggestion } from "../application/ports.js";

/**
 * Lettres accentuées ramenées à leur lettre de base, comme `searchable` (décomposition NFD) : la conversion se fait
 * AVANT `lower()`, pour ne pas dépendre de la collation de la base. Une lettre absente d'ici devient une espace, comme
 * dans `searchable` (« œ » par exemple).
 */
const ACCENTED = "ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝŸàáâãäåçèéêëìíîïñòóôõöùúûüýÿ";
const PLAIN = "AAAAAACEEEEIIIINOOOOOUUUUYYaaaaaaceeeeiiiinooooouuuuyy";
/** Un mot venu de `searchable` ne contient que [a-z0-9] : ni `%`, ni `_`, ni `\` à échapper dans LIKE. */
const SEARCH_TERM = /^[a-z0-9]{1,40}$/;

/**
 * Boutique officielle sans aucun produit en ligne (S9-T22, ADR-0085) : ni dans l'annuaire, ni dans les suggestions. Elle
 * revient seule avec son premier produit. Mêmes conditions que `withCounts`. Les boutiques des vendeurs restent listées.
 */
const NOT_EMPTY_OFFICIAL = Prisma.sql`(NOT s."official" OR EXISTS (
  SELECT 1 FROM "catalog"."products" p
  JOIN "catalog"."listings" l ON l."id" = p."listing_id"
  WHERE p."shop_id" = s."shop_id" AND p."status" = 'PUBLISHED' AND NOT p."shop_suspended"
    AND l."status" = 'PUBLISHED' AND l."merged_into_id" IS NULL))`;

type SellerRow = {
  shop_id: string;
  name: string;
  slug: string;
  city: string;
  neighborhood: string | null;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  description: string;
  official: boolean;
  active: boolean;
  since: Date;
  logo_version: string | null;
  cover_version: string | null;
};

/**
 * Annuaire et pages publiques des boutiques (S7.5-T07, ADR-0054), lus dans la copie du catalogue (`catalog.sellers`) :
 * le catalogue ne lit jamais les tables du module vendors. Seules les boutiques actives sortent. Requêtes paramétrées.
 */
@Injectable()
export class PrismaPublicShopsRepository implements PublicShops {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: {
    city?: string;
    neighborhood?: string;
    page: number;
    pageSize: number;
  }): Promise<Page<PublicShop>> {
    const cityFilter = query.city ? Prisma.sql`AND s."city" = ${query.city}` : Prisma.empty;
    const counted = await this.prisma.$queryRaw<{ total: number }[]>`
      SELECT count(*)::int AS total FROM "catalog"."sellers" s WHERE s."active" AND ${NOT_EMPTY_OFFICIAL} ${cityFilter}`;
    const total = counted[0]?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
    const page = Math.min(query.page, totalPages);
    // Boutique officielle d'abord, puis celles du quartier du client, puis par nom (l'identifiant départage)
    const nearFirst = query.neighborhood
      ? Prisma.sql`(s."neighborhood" IS NOT DISTINCT FROM ${query.neighborhood}) DESC,`
      : Prisma.empty;
    const rows = await this.prisma.$queryRaw<SellerRow[]>`
      SELECT s."shop_id", s."name", s."slug", s."city", s."neighborhood", s."description", s."official",
             s."active", s."since", s."logo_version", s."cover_version",
             s."landmark", s."latitude", s."longitude"
      FROM "catalog"."sellers" s
      WHERE s."active" AND ${NOT_EMPTY_OFFICIAL} ${cityFilter}
      ORDER BY s."official" DESC, ${nearFirst} lower(s."name"), s."shop_id"
      LIMIT ${query.pageSize} OFFSET ${(page - 1) * query.pageSize}`;
    return {
      items: await this.withCounts(rows),
      page,
      pageSize: query.pageSize,
      total,
      totalPages,
    };
  }

  async findActiveBySlug(slug: string): Promise<PublicShop | null> {
    const rows = await this.prisma.$queryRaw<SellerRow[]>`
      SELECT s."shop_id", s."name", s."slug", s."city", s."neighborhood", s."description", s."official",
             s."active", s."since", s."logo_version", s."cover_version",
             s."landmark", s."latitude", s."longitude"
      FROM "catalog"."sellers" s
      WHERE s."slug" = ${slug} AND s."active"`;
    return (await this.withCounts(rows))[0] ?? null;
  }

  async suggest(terms: readonly string[], limit: number): Promise<ShopSuggestion[]> {
    const words = terms.filter((t) => SEARCH_TERM.test(t));
    if (!words.length || words.length !== terms.length || limit < 1) return [];
    // Nom ramené à « mots simples » (comme `searchable`) ; chaque mot doit y figurer, n'importe où.
    // Table courte (une ligne par boutique validée) : lecture complète acceptée (ADR-0062).
    const name = Prisma.sql`regexp_replace(lower(translate(s."name", ${ACCENTED}, ${PLAIN})), '[^a-z0-9]+', ' ', 'g')`;
    const each = words.map((w) => Prisma.sql`${name} LIKE ${`%${w}%`}`);
    return this.prisma.$queryRaw<ShopSuggestion[]>`
      SELECT s."slug", s."name", s."city", s."official"
      FROM "catalog"."sellers" s
      WHERE s."active" AND ${NOT_EMPTY_OFFICIAL} AND ${Prisma.join(each, " AND ")}
      ORDER BY s."official" DESC, lower(s."name"), s."shop_id"
      LIMIT ${Math.min(limit, 10)}`;
  }

  /** Nombre de fiches visibles (publiées, non fusionnées) où chaque boutique a une offre visible. */
  private async withCounts(rows: readonly SellerRow[]): Promise<PublicShop[]> {
    if (!rows.length) return [];
    const counts = await this.prisma.$queryRaw<{ shop_id: string; n: number }[]>`
      SELECT p."shop_id", count(DISTINCT p."listing_id")::int AS n
      FROM "catalog"."products" p
      JOIN "catalog"."listings" l ON l."id" = p."listing_id"
      WHERE p."shop_id" = ANY(${rows.map((r) => r.shop_id)}::uuid[])
        AND p."status" = 'PUBLISHED' AND NOT p."shop_suspended"
        AND l."status" = 'PUBLISHED' AND l."merged_into_id" IS NULL
      GROUP BY p."shop_id"`;
    const byShop = new Map(counts.map((c) => [c.shop_id, c.n]));
    return rows.map((r) => ({
      shopId: r.shop_id,
      name: r.name,
      slug: r.slug,
      city: r.city,
      neighborhood: r.neighborhood,
      landmark: r.landmark,
      latitude: r.latitude,
      longitude: r.longitude,
      description: r.description,
      official: r.official,
      active: r.active,
      since: r.since,
      logoVersion: r.logo_version,
      coverVersion: r.cover_version,
      productCount: byShop.get(r.shop_id) ?? 0,
    }));
  }
}
