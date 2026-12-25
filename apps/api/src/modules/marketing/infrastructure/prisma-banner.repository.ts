import { Injectable } from "@nestjs/common";
import { TransactionContext } from "../../../database/transaction-context.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { BannerRepository } from "../application/ports.js";
import type { Banner, BannerTheme, ImageSize, ProcessedBannerImage } from "../domain/banner.js";

type Row = Prisma.BannerGetPayload<object>;
type DbTheme = Row["theme"];

const THEME_TO_DB: Record<BannerTheme, DbTheme> = {
  christmas: "CHRISTMAS",
  new_year: "NEW_YEAR",
  independence: "INDEPENDENCE",
  sales: "SALES",
  announcement: "ANNOUNCEMENT",
};
const THEME_FROM_DB: Record<DbTheme, BannerTheme> = {
  CHRISTMAS: "christmas",
  NEW_YEAR: "new_year",
  INDEPENDENCE: "independence",
  SALES: "sales",
  ANNOUNCEMENT: "announcement",
};
const dayOf = (date: Date | null) => date?.toISOString().slice(0, 10) ?? null;
const dateOf = (day: string | null) => (day ? new Date(`${day}T00:00:00Z`) : null);

const toBanner = (row: Row): Banner => ({
  ...row,
  theme: THEME_FROM_DB[row.theme],
  startsOn: dayOf(row.startsOn),
  endsOn: dayOf(row.endsOn),
});
const toRow = (banner: Banner) => ({
  ...banner,
  theme: THEME_TO_DB[banner.theme],
  startsOn: dateOf(banner.startsOn),
  endsOn: dateOf(banner.endsOn),
});

/** Publicités (schéma `marketing`, S9-T07). */
@Injectable()
export class PrismaBannerRepository implements BannerRepository {
  constructor(private readonly tx: TransactionContext) {}

  async list(): Promise<Banner[]> {
    const rows = await this.tx.db.banner.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    });
    return rows.map(toBanner);
  }

  async lock(id: string): Promise<Banner | null> {
    await this.tx.db
      .$queryRaw`SELECT "id" FROM "marketing"."banners" WHERE "id" = ${id}::uuid FOR UPDATE`;
    return this.find(id);
  }

  async find(id: string): Promise<Banner | null> {
    const row = await this.tx.db.banner.findUnique({ where: { id } });
    return row ? toBanner(row) : null;
  }

  async countForCreation(): Promise<number> {
    await this.tx.db
      .$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('marketing.banners', 0))`;
    return this.tx.db.banner.count();
  }

  async create(banner: Banner): Promise<void> {
    await this.tx.db.banner.create({ data: toRow(banner) });
  }

  async update(banner: Banner): Promise<void> {
    await this.tx.db.banner.update({ where: { id: banner.id }, data: toRow(banner) });
  }

  async remove(id: string): Promise<void> {
    await this.tx.db.banner.delete({ where: { id } });
  }

  async saveImage(id: string, image: ProcessedBannerImage | null): Promise<void> {
    if (!image) {
      await this.tx.db.bannerImage.deleteMany({ where: { bannerId: id } });
      return;
    }
    const data = {
      large: Uint8Array.from(image.large),
      small: Uint8Array.from(image.small),
      sha256: image.sha256,
    };
    await this.tx.db.bannerImage.upsert({
      where: { bannerId: id },
      create: { bannerId: id, ...data },
      update: data,
    });
  }

  async imageHash(id: string): Promise<string | null> {
    const row = await this.tx.db.bannerImage.findUnique({
      where: { bannerId: id },
      select: { sha256: true },
    });
    return row?.sha256 ?? null;
  }

  async image(id: string, size: ImageSize): Promise<Uint8Array | null> {
    // Une seule des deux tailles est lue
    const row = await this.tx.db.bannerImage.findUnique({
      where: { bannerId: id },
      select: { large: size === "large", small: size === "small" },
    });
    const bytes = row?.[size] as Uint8Array | undefined;
    return bytes ? new Uint8Array(bytes) : null;
  }
}
