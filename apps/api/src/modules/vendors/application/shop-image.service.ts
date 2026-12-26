import { Inject, Injectable } from "@nestjs/common";
import { AuditLog, type AuditContext } from "../../audit/index.js";
import { validateReason, type Shop } from "../domain/shop.js";
import {
  shopImageChanged,
  shopImageNotFound,
  versionOf,
  type ProcessedShopImage,
  type ShopImageInfo,
  type ShopImageKind,
} from "../domain/shop-image.js";
import { VendorsError } from "../domain/vendors-error.js";
import {
  SHOP_IMAGE_PROCESSOR,
  SHOP_IMAGE_REPOSITORY,
  SHOP_LISTING,
  SHOP_REPOSITORY,
  VENDORS_TRANSACTION,
  type PendingShopImage,
  type ShopImageProcessor,
  type ShopImageRepository,
  type ShopListing,
  type ShopRepository,
  type VendorsTransaction,
  VENDOR_NOTICE_OUTBOX,
  type VendorNoticeOutbox,
} from "./ports.js";

/** Images à examiner montrées à la fois. */
const PENDING_LIMIT = 50;
const AUDIT_DETAIL_MAX = 100;

type Change = "proposed" | "withdrawn" | "approved" | "rejected" | "removed";

/**
 * Logo et photo de couverture des boutiques (S9-T12, ADR-0075). Le vendeur d'une boutique ACTIVE propose ; l'équipe
 * Catalogue valide ou refuse la version qu'elle a VUE ; seule une image validée est publique. Tout est journalisé.
 */
@Injectable()
export class ShopImageService {
  clock: () => Date = () => new Date();

  constructor(
    @Inject(SHOP_REPOSITORY) private readonly shops: ShopRepository,
    @Inject(SHOP_IMAGE_REPOSITORY) private readonly images: ShopImageRepository,
    @Inject(SHOP_IMAGE_PROCESSOR) private readonly processor: ShopImageProcessor,
    @Inject(SHOP_LISTING) private readonly listing: Pick<ShopListing, "setSellerImage">,
    @Inject(VENDORS_TRANSACTION) private readonly tx: VendorsTransaction,
    @Inject(AuditLog) private readonly audit: Pick<AuditLog, "record">,
    @Inject(VENDOR_NOTICE_OUTBOX)
    private readonly notices: Pick<VendorNoticeOutbox, "add" | "cancel">,
  ) {}

  async mine(accountId: string): Promise<ShopImageInfo[]> {
    return this.images.listOf((await this.ownShop(accountId)).id);
  }

  /** Réencodage AVANT la transaction (calcul long, aucune ligne verrouillée), après le contrôle de la boutique. */
  async propose(
    accountId: string,
    kind: ShopImageKind,
    bytes: Uint8Array,
    context: AuditContext,
  ): Promise<ShopImageInfo[]> {
    requireActive(await this.ownShop(accountId));
    const image = await this.processor.process(kind, bytes);
    return this.tx.run(async () => {
      const shop = requireActive(await this.lockOwn(accountId));
      await this.notices.cancel(shop.id, `image:${kind}`);
      const current = await this.images.listOf(shop.id);
      // Déjà publique : rien à examiner ; une autre proposition, en attente ou refusée, est abandonnée (relecture)
      if (current.some((i) => i.kind === kind && i.live && i.sha256 === image.sha256)) {
        if ((await this.images.remove(shop.id, kind, true)) > 0)
          await this.record(accountId, shop, kind, "withdrawn", context);
        return this.images.listOf(shop.id);
      }
      await this.images.propose(shop.id, kind, image, this.clock());
      await this.record(accountId, shop, kind, "proposed", context, image.sha256);
      return this.images.listOf(shop.id);
    });
  }

  /** Retire l'image publique et la proposition. Permis aussi à une boutique suspendue : retirer ne publie rien. */
  remove(accountId: string, kind: ShopImageKind, context: AuditContext): Promise<ShopImageInfo[]> {
    return this.tx.run(async () => {
      const shop = await this.lockOwn(accountId);
      await this.notices.cancel(shop.id, `image:${kind}`);
      if ((await this.images.remove(shop.id, kind)) === 0) throw shopImageNotFound();
      await this.listing.setSellerImage(shop.id, kind, null);
      await this.record(accountId, shop, kind, "removed", context);
      return this.images.listOf(shop.id);
    });
  }

  async mineImage(
    accountId: string,
    kind: ShopImageKind,
    live: boolean,
  ): Promise<ProcessedShopImage> {
    const shop = await this.ownShop(accountId);
    return found(await this.images.read(shop.id, kind, live));
  }

  // --- Équipe Catalogue ---

  pending(): Promise<PendingShopImage[]> {
    return this.images.pending(PENDING_LIMIT);
  }

  async pendingImage(shopId: string, kind: ShopImageKind): Promise<ProcessedShopImage> {
    return found(await this.images.read(shopId, kind, false));
  }

  /** `reason` vide : valider ; sinon refuser. `version` : celle que l'équipe a vue. */
  decide(
    staffId: string,
    shopId: string,
    kind: ShopImageKind,
    version: string,
    reason: string | null,
    context: AuditContext,
  ): Promise<PendingShopImage[]> {
    const why = reason === null ? null : validateReason(reason);
    return this.tx.run(async () => {
      const shop = await this.shops.lockById(shopId);
      if (!shop) throw shopImageNotFound();
      if (shop.ownerAccountId?.toLowerCase() === staffId.toLowerCase())
        throw new VendorsError(
          "BOUTIQUE_SUR_SOI_INTERDITE",
          "vous ne pouvez pas décider pour votre propre boutique",
        );
      requireActive(shop);
      const draft = (await this.images.listOf(shopId)).find((i) => i.kind === kind && !i.live);
      if (!draft || draft.reason !== null || versionOf(draft.sha256) !== version)
        throw shopImageChanged();
      const now = this.clock();
      if (why === null) {
        await this.images.publish(shopId, kind, staffId, now);
        await this.listing.setSellerImage(shopId, kind, version);
      } else await this.images.reject(shopId, kind, staffId, why, now);
      await this.record(
        staffId,
        shop,
        kind,
        why === null ? "approved" : "rejected",
        context,
        draft.sha256,
        why,
      );
      await this.notices.add(
        shopId,
        {
          kind: why === null ? "image_approved" : "image_rejected",
          topic: `image:${kind}`,
          subject: kind,
          reason: why,
        },
        now,
      );
      return this.images.pending(PENDING_LIMIT);
    });
  }

  // --- Public ---

  /** Image validée d'une boutique ACTIVE ; sinon introuvable, même réponse dans tous les cas. */
  async publicImage(slug: string, kind: ShopImageKind): Promise<ProcessedShopImage> {
    const shop = await this.shops.findBySlug(slug);
    if (shop?.status !== "active") throw shopImageNotFound();
    return found(await this.images.read(shop.id, kind, true));
  }

  private async ownShop(accountId: string): Promise<Shop> {
    const shop = await this.shops.findByOwner(accountId);
    if (!shop) throw new VendorsError("BOUTIQUE_INTROUVABLE", "boutique introuvable");
    return shop;
  }

  /** Verrouillée : une suspension ou une décision faite au même instant attend, ou passe avant. */
  private async lockOwn(accountId: string): Promise<Shop> {
    const shop = await this.shops.lockById((await this.ownShop(accountId)).id);
    if (!shop) throw new VendorsError("BOUTIQUE_INTROUVABLE", "boutique introuvable");
    return shop;
  }

  private record(
    accountId: string,
    shop: Shop,
    kind: ShopImageKind,
    change: Change,
    context: AuditContext,
    sha256?: string,
    reason?: string | null,
  ): Promise<void> {
    return this.audit.record({
      action: "shop.image_changed",
      actor: { type: "account", id: accountId },
      target: { type: "shop", id: shop.id },
      details: {
        name: shop.name,
        image: kind,
        change,
        ...(sha256 ? { sha256 } : {}),
        ...(reason ? { reason: reason.replace(/\s+/g, " ").slice(0, AUDIT_DETAIL_MAX) } : {}),
      },
      context,
    });
  }
}

function requireActive(shop: Shop): Shop {
  if (shop.status !== "active")
    throw new VendorsError("BOUTIQUE_INACTIVE", "la boutique n'est pas active");
  return shop;
}

function found(image: ProcessedShopImage | null): ProcessedShopImage {
  if (!image) throw shopImageNotFound();
  return image;
}
