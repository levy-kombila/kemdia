import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { AuditLog, type AuditContext } from "../../audit/index.js";
import { BannerError } from "../domain/banner-error.js";
import {
  BANNER_RULES,
  checkContent,
  stateOf,
  unknownBanner,
  visibleBanners,
  type Banner,
  type BannerContent,
  type ImageSize,
} from "../domain/banner.js";
import {
  BANNER_IMAGES,
  BANNER_REPOSITORY,
  MARKETING_TRANSACTION,
  type BannerImageProcessor,
  type BannerRepository,
  type MarketingTransaction,
} from "./ports.js";

type Change = "created" | "updated" | "deleted" | "image_added" | "image_removed";

/** Publicités de l'accueil (S9-T07, ADR-0070) : gérées par l'équipe Catalogue, chaque changement est journalisé. */
@Injectable()
export class BannerService {
  clock: () => Date = () => new Date();

  constructor(
    @Inject(BANNER_REPOSITORY) private readonly banners: BannerRepository,
    @Inject(BANNER_IMAGES) private readonly processor: BannerImageProcessor,
    @Inject(MARKETING_TRANSACTION) private readonly tx: MarketingTransaction,
    @Inject(AuditLog) private readonly audit: Pick<AuditLog, "record">,
  ) {}

  /** Accueil du site : celles du moment. */
  async visible(): Promise<Banner[]> {
    return visibleBanners(await this.banners.list(), this.clock());
  }

  list(): Promise<Banner[]> {
    return this.banners.list();
  }

  create(staffId: string, input: BannerContent, context: AuditContext): Promise<Banner> {
    const content = checkContent(input);
    return this.tx.run(async () => {
      if ((await this.banners.countForCreation()) >= BANNER_RULES.maxBanners)
        throw new BannerError(
          "TROP_DE_PUBLICITES",
          `${BANNER_RULES.maxBanners} publicités au plus : supprimez-en une ancienne`,
        );
      const now = this.clock();
      const banner: Banner = {
        ...content,
        id: randomUUID(),
        imageVersion: null,
        createdAt: now,
        updatedAt: now,
      };
      await this.banners.create(banner);
      await this.record(staffId, banner.id, "created", context);
      return banner;
    });
  }

  update(
    staffId: string,
    id: string,
    input: BannerContent,
    context: AuditContext,
  ): Promise<Banner> {
    const content = checkContent(input);
    return this.change(staffId, id, "updated", context, async (banner) => {
      const next = { ...banner, ...content, updatedAt: this.clock() };
      await this.banners.update(next);
      return next;
    });
  }

  async remove(staffId: string, id: string, context: AuditContext): Promise<void> {
    await this.change(staffId, id, "deleted", context, async (banner) => {
      await this.banners.remove(id);
      return banner;
    });
  }

  /** Réencodage AVANT la transaction (calcul long, aucune ligne verrouillée). */
  async setImage(
    staffId: string,
    id: string,
    bytes: Uint8Array,
    context: AuditContext,
  ): Promise<Banner> {
    if (!(await this.banners.find(id))) throw unknownBanner();
    const image = await this.processor.process(bytes);
    return this.change(staffId, id, "image_added", context, async (banner) => {
      const next = {
        ...banner,
        imageVersion: image.sha256.slice(0, 16),
        updatedAt: this.clock(),
      };
      await this.banners.saveImage(id, image);
      await this.banners.update(next);
      return next;
    });
  }

  removeImage(staffId: string, id: string, context: AuditContext): Promise<Banner> {
    return this.change(staffId, id, "image_removed", context, async (banner) => {
      const next = { ...banner, imageVersion: null, updatedAt: this.clock() };
      await this.banners.saveImage(id, null);
      await this.banners.update(next);
      return next;
    });
  }

  /** Image publique : seulement celle d'une publicité en ligne. L'équipe voit aussi les brouillons. */
  async image(
    id: string,
    size: ImageSize,
    staff: boolean,
    knownEtag?: string,
  ): Promise<{ etag: string; bytes: Uint8Array | null }> {
    if (!staff) {
      const banner = await this.banners.find(id);
      if (!banner || stateOf(banner, this.clock()) !== "live") throw unknownBanner();
    }
    const sha256 = await this.banners.imageHash(id);
    if (!sha256) throw unknownBanner();
    const etag = `"${sha256.slice(0, 32)}-${size}"`;
    // Déjà chez le visiteur : les octets ne sont pas lus en base
    if (knownEtag === etag) return { etag, bytes: null };
    const bytes = await this.banners.image(id, size);
    if (!bytes) throw unknownBanner();
    return { etag, bytes };
  }

  private change(
    staffId: string,
    id: string,
    change: Change,
    context: AuditContext,
    work: (banner: Banner) => Promise<Banner>,
  ): Promise<Banner> {
    return this.tx.run(async () => {
      const banner = await this.banners.lock(id);
      if (!banner) throw unknownBanner();
      const next = await work(banner);
      await this.record(staffId, id, change, context);
      return next;
    });
  }

  private record(staffId: string, id: string, change: Change, context: AuditContext) {
    return this.audit.record({
      action: "banner.changed",
      actor: { type: "account", id: staffId },
      target: { type: "banner", id },
      details: { change },
      context,
    });
  }
}
