import type { KycDocumentKind, KycFile, KycHolderKind, KycStatus } from "../domain/kyc.js";
import type { Shop, ShopStatus } from "../domain/shop.js";
import type { ProcessedShopImage, ShopImageInfo, ShopImageKind } from "../domain/shop-image.js";

import type { VendorNotice, VendorNoticeKind } from "../domain/vendor-notice.js";

/** Ports dont les cas d'utilisation des boutiques ont besoin (implémentés dans `infrastructure/`). */

export const SHOP_REPOSITORY = Symbol("SHOP_REPOSITORY");
export const VENDORS_TRANSACTION = Symbol("VENDORS_TRANSACTION");
/** Avis des clients d'une fiche fusionnée (module reviews, S8-T01). */
export const LISTING_REVIEWS = Symbol("LISTING_REVIEWS");
export const VENDORS_RANDOM = Symbol("VENDORS_RANDOM");

/** Position dans la file des boutiques (ordre : demande la plus ancienne d'abord). */
export interface ShopCursor {
  submittedAt: Date;
  id: string;
}

export interface ClosedShop {
  shopId: string;
  name: string;
  city: string;
  orders: number;
  deliveredOrders: number;
  deliveredAmount: number;
  closedBy: string;
  closedAt: Date;
}

export interface ShopRepository {
  findById(id: string): Promise<Shop | null>;
  findByOwner(accountId: string): Promise<Shop | null>;
  /** Boutique par son adresse (import du catalogue, S8-T03). */
  findBySlug(slug: string): Promise<Shop | null>;
  /**
   * Import du catalogue (S8-T03) : verrou unique pour toute l'API jusqu'à la fin de la transaction ; `false` si un
   * autre import le tient déjà (sans attendre).
   */
  tryLockCatalogImport(): Promise<boolean>;
  /** Lit la boutique et la verrouille jusqu'à la fin de la transaction (décisions concurrentes). */
  lockById(id: string): Promise<Shop | null>;
  /**
   * Sérialise les demandes d'un même compte jusqu'à la fin de la transaction (deux envois simultanés du formulaire ne
   * créent jamais deux boutiques, même quand aucune ligne n'existe encore à verrouiller).
   */
  lockOwner(accountId: string): Promise<void>;
  /**
   * Boutique du compte, verrouillée en partage jusqu'à la fin de la transaction (S6-T02) : une suspension attend la fin
   * de l'écriture du vendeur, et le vendeur n'écrit jamais pour une boutique suspendue entre-temps.
   */
  shareLockByOwner(accountId: string): Promise<Shop | null>;
  /** Une AUTRE boutique que `exceptId` a-t-elle cette clé de nom ? */
  isNameTaken(nameKey: string, exceptId?: string): Promise<boolean>;
  /** Une AUTRE boutique que `exceptId` a-t-elle cette adresse ? */
  isSlugTaken(slug: string, exceptId?: string): Promise<boolean>;
  /** `false` : un nom ou une adresse déjà pris entre-temps (index unique). */
  insert(shop: Shop, now: Date): Promise<boolean>;
  /** `false` : un nom ou une adresse déjà pris entre-temps (index unique). */
  update(shop: Shop, now: Date): Promise<boolean>;
  /**
   * Efface la boutique et tout ce que le module garde d'elle (S9-T20) : dossier de vérification et pièces, logo et
   * couverture, avis en attente, nouveautés, abonnements des clients.
   */
  delete(shopId: string): Promise<void>;
  /** Trace d'une boutique effacée qui a eu des commandes (S9-T31). */
  recordClosed(closed: ClosedShop): Promise<void>;
  list(query: {
    status?: ShopStatus | undefined;
    limit: number;
    after?: ShopCursor | undefined;
  }): Promise<{ items: Shop[]; next: ShopCursor | null }>;
}

/** Produits d'une boutique dans le catalogue : cachés à la suspension, montrés à la réactivation (S6-T02). */
export const SHOP_LISTING = Symbol("SHOP_LISTING");
export interface SellerProfile {
  name: string;
  slug: string;
  city: string;
  neighborhood: string | null;
  /** Repère et position GPS publics (S9-T21). */
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  description: string;
  official: boolean;
  active: boolean;
  since: Date;
}

export interface ShopListing {
  setShopSuspended(shopId: string, suspended: boolean): Promise<number>;
  /**
   * Copie publique de la boutique dans le catalogue : à côté de ses offres (S7.5-T02) et sur sa page publique
   * (S7.5-T07). La date `since` n'est retenue qu'à la création de la copie (première validation).
   */
  syncSeller(shopId: string, seller: SellerProfile): Promise<void>;
  /** Versions publiques du logo ou de la couverture (S9-T12) ; `null` : aucune. */
  setSellerImage(shopId: string, kind: ShopImageKind, version: string | null): Promise<void>;
}

/** Fermeture définitive (S9-T20) : offres, fiches et photos d'une boutique, dans le catalogue. */
export const SHOP_CATALOG = Symbol("SHOP_CATALOG");
export interface ShopCatalog {
  /** `removedListings` : fiches effacées avec elle (plus aucun vendeur). */
  deleteShop(
    shopId: string,
  ): Promise<{ products: number; sharedListings: number; removedListings: string[] }>;
}

/** Commandes d'une boutique qui ferme (S9-T31) : elles sont gardées, et doivent toutes être terminées. */
export const SHOP_ORDERS = Symbol("SHOP_ORDERS");
export interface ShopOrdersSummary {
  /** Toutes, annulées comprises */
  orders: number;
  /** En cours, ou livrées sans que l'argent soit encaissé */
  unfinished: number;
  delivered: number;
  /** Montant de SES articles dans les commandes livrées (FCFA) */
  deliveredAmount: number;
  lastDeliveredAt: Date | null;
}
export interface ShopOrders {
  summaryForShop(shopId: string): Promise<ShopOrdersSummary>;
}

/** Transaction de la base, partagée avec le module identity (rôle) et le journal d'audit. */
export interface VendorsTransaction {
  /** `timeoutMs` : durée maximale de la transaction (10 s par défaut ; l'import du catalogue en demande plus). */
  run<T>(work: () => Promise<T>, options?: { timeoutMs?: number }): Promise<T>;
}

export interface VendorsRandom {
  uuid(): string;
  /** 4 caractères [a-z0-9] pour départager deux adresses de boutique identiques. */
  slugSuffix(): string;
}

// --- Logo et couverture (S9-T12, ADR-0075) ---

export const SHOP_IMAGE_REPOSITORY = Symbol("SHOP_IMAGE_REPOSITORY");
export const SHOP_IMAGE_PROCESSOR = Symbol("SHOP_IMAGE_PROCESSOR");

export interface ShopImageProcessor {
  process(kind: ShopImageKind, bytes: Uint8Array): Promise<ProcessedShopImage>;
}
/** Image à examiner, avec sa boutique. */
export interface PendingShopImage extends ShopImageInfo {
  shopId: string;
  shopName: string;
}
export interface ShopImageRepository {
  listOf(shopId: string): Promise<ShopImageInfo[]>;
  /** Propose une image (remplace la précédente proposition, jamais l'image publique). */
  propose(shopId: string, kind: ShopImageKind, image: ProcessedShopImage, now: Date): Promise<void>;
  /** La proposition en attente devient l'image publique. */
  publish(shopId: string, kind: ShopImageKind, by: string, now: Date): Promise<void>;
  reject(shopId: string, kind: ShopImageKind, by: string, reason: string, now: Date): Promise<void>;
  /** Retire l'image publique et la proposition, ou la proposition seule (`draftOnly`). */
  remove(shopId: string, kind: ShopImageKind, draftOnly?: boolean): Promise<number>;
  /** En attente, la plus ancienne d'abord ; boutiques actives seulement. */
  pending(limit: number): Promise<PendingShopImage[]>;
  read(shopId: string, kind: ShopImageKind, live: boolean): Promise<ProcessedShopImage | null>;
}

// --- E-mail « nouvelle commande » au vendeur (S6-T07, ADR-0038) ---

/** Ce que l'e-mail dit d'une commande : jamais le nom, le téléphone ni l'adresse du client. */
export interface NewOrderNotice {
  firstName: string;
  shopName: string;
  reference: string;
  itemCount: number;
  subtotal: number;
  dueAt: Date;
}

export const VENDOR_ORDER_MAILER = Symbol("VENDOR_ORDER_MAILER");
export interface VendorOrderMailer {
  /** `false` : aucun envoi d'e-mail configuré (les e-mails attendent) */
  readonly available: boolean;
  send(to: string, notice: NewOrderNotice): Promise<void>;
}

// --- Avis au vendeur : décisions de l'équipe (S9-T15, ADR-0078) ---

export const VENDOR_NOTICE_OUTBOX = Symbol("VENDOR_NOTICE_OUTBOX");
export const VENDOR_NOTICE_MAILER = Symbol("VENDOR_NOTICE_MAILER");

export interface DueNotice {
  id: string;
  kind: VendorNoticeKind;
  subject: string | null;
  reason: string | null;
  /** Essais, celui-ci compris */
  attempts: number;
}
export interface VendorNoticeOutbox {
  /** Dans la transaction de la décision : tout ou rien. */
  add(shopId: string, notice: VendorNotice, now: Date): Promise<void>;
  /** Le vendeur a changé l'élément : l'avis pas encore envoyé ne vaut plus rien. */
  cancel(shopId: string, topic: string): Promise<void>;
  /** Heure du prochain avis à envoyer ; `null` : aucun. */
  nextAt(): Promise<Date | null>;
  /** Boutiques qui ont un avis à envoyer maintenant. */
  dueShops(now: Date, limit: number): Promise<string[]>;
  /** Réserve les avis de la boutique (ceux à l'heure et ceux qui attendaient d'être réunis). */
  claim(shopId: string, now: Date): Promise<DueNotice[]>;
  remove(ids: readonly string[]): Promise<void>;
  purge(before: Date): Promise<number>;
}
export interface VendorNews {
  firstName: string;
  shopName: string;
  notices: readonly DueNotice[];
}
export interface VendorNoticeMailer {
  /** `false` : aucun envoi d'e-mail configuré */
  readonly available: boolean;
  send(to: string, news: VendorNews): Promise<void>;
}

// --- Suivre une boutique (S9-T17, ADR-0080) ---

export const FOLLOW_REPOSITORY = Symbol("FOLLOW_REPOSITORY");
export const SHOP_NEWS = Symbol("SHOP_NEWS");
export const FOLLOW_MAILER = Symbol("FOLLOW_MAILER");
export const NEWS_CATALOG = Symbol("NEWS_CATALOG");

export interface FollowedShop {
  slug: string;
  name: string;
  city: string;
  neighborhood: string | null;
  official: boolean;
  logoSha256: string | null;
  followedAt: Date;
}
/** Première mise en ligne d'un produit, écrite avec elle ; sans effet si le produit est déjà connu. */
export interface ShopNewsLog {
  published(shopId: string, productId: string, now: Date): Promise<void>;
}
export interface DueFollower {
  accountId: string;
  unsubscribeToken: string;
  newsUntil: Date;
  lastEmailAt: Date | null;
}
export interface FollowRepository {
  /** Crée ou verrouille le suivi du compte ; renvoie le nombre de boutiques suivies. */
  lockFollower(accountId: string, now: Date): Promise<number>;
  add(accountId: string, shopId: string, now: Date): Promise<void>;
  remove(accountId: string, shopId: string): Promise<void>;
  isFollowing(accountId: string, slug: string): Promise<boolean>;
  /** Boutiques actives seulement. */
  list(accountId: string): Promise<FollowedShop[]>;
  emailsOf(accountId: string): Promise<boolean>;
  /** Remis en marche : seulement les nouveautés d'après `now`. */
  setEmails(accountId: string, emails: boolean, now: Date): Promise<void>;
  /** Arrêt par le lien d'un e-mail ; `false` : jeton inconnu. */
  stopByToken(token: string): Promise<boolean>;
  countOf(shopId: string): Promise<number>;
  // Envoi
  /** Clients avec une nouveauté assez ancienne, sans e-mail depuis `lastEmailBefore`. */
  due(query: { lastEmailBefore: Date; newsBefore: Date; limit: number }): Promise<DueFollower[]>;
  emailedSince(since: Date): Promise<number>;
  /** Réserve l'envoi ; `false` : déjà pris, ou e-mails arrêtés entre-temps. */
  claim(follower: DueFollower, now: Date): Promise<boolean>;
  /** Annule la réservation. `seen` : rien de visible à annoncer, ces nouveautés sont passées. */
  release(follower: DueFollower, now: Date, seen: boolean): Promise<void>;
  /** Nouveautés de ses boutiques depuis `newsUntil`, la plus récente d'abord. */
  newsFor(follower: DueFollower, now: Date, limit: number): Promise<string[]>;
}
export interface NewsProduct {
  id: string;
  title: string;
  slug: string;
  price: number;
  shopName: string;
}
/** Produits visibles en ce moment (module catalog), dans l'ordre demandé. */
export interface NewsCatalog {
  visibleOffers(productIds: readonly string[]): Promise<NewsProduct[]>;
}
export interface FollowNews {
  firstName: string;
  unsubscribeToken: string;
  products: readonly NewsProduct[];
}
export interface FollowMailer {
  /** `false` : aucun envoi configuré, ou adresse du site inconnue (pas de lien d'arrêt possible) */
  readonly available: boolean;
  send(to: string, news: FollowNews): Promise<void>;
}

// --- Vérification des vendeurs, KYC (S6-T08, ADR-0039) ---

export const KYC_REPOSITORY = Symbol("KYC_REPOSITORY");
export const KYC_BOX = Symbol("KYC_BOX");
export const KYC_IMAGE_PROCESSOR = Symbol("KYC_IMAGE_PROCESSOR");

/** Numéros sensibles, chiffrés (boîtes AES-256-GCM). */
export interface KycSecrets {
  idNumber: Uint8Array;
  payoutAccount: Uint8Array;
}

/** Ligne de la file de l'équipe. */
export interface KycSummary {
  shopId: string;
  shopName: string;
  status: KycStatus;
  holderKind: KycHolderKind;
  submittedAt: Date;
  reviewedAt: Date | null;
}

/** Position dans la file (envoi le plus ancien d'abord). */
export interface KycCursor {
  submittedAt: Date;
  shopId: string;
}

export interface KycRepository {
  find(shopId: string): Promise<KycFile | null>;
  /** Lit le dossier et le verrouille jusqu'à la fin de la transaction. */
  lock(shopId: string): Promise<KycFile | null>;
  /**
   * Enregistre le dossier. `secrets` : nouveaux numéros chiffrés (création ou modification par le vendeur) ; absent :
   * seuls statut, dates et motif changent. Les photos qui ne sont plus dans `file.documents` sont effacées.
   */
  save(file: KycFile, now: Date, secrets?: KycSecrets): Promise<void>;
  readSecrets(shopId: string): Promise<KycSecrets | null>;
  /** Ajoute ou remplace la photo de cette sorte. */
  putDocument(shopId: string, kind: KycDocumentKind, id: string, box: Uint8Array): Promise<Date>;
  readDocument(shopId: string, kind: KycDocumentKind): Promise<Uint8Array | null>;
  /** File de l'équipe : dossiers ENVOYÉS seulement (un brouillon reste chez le vendeur). */
  list(query: {
    status?: Exclude<KycStatus, "draft"> | undefined;
    limit: number;
    after?: KycCursor | undefined;
  }): Promise<{ items: KycSummary[]; next: KycCursor | null }>;
  /** Efface les photos des dossiers décidés depuis 30 jours ; renvoie le nombre de photos effacées. */
  purgeDocuments(now: Date): Promise<number>;
}

/** Chiffrement des numéros et des photos (clé KYC_ENCRYPTION_KEY). `context` est lié à la boîte (données associées). */
export interface KycBox {
  readonly available: boolean;
  seal(plain: Uint8Array, context: string): Uint8Array;
  open(box: Uint8Array, context: string): Uint8Array;
}

/** Photo de pièce : format vérifié, réencodée en WebP sans métadonnées (ni EXIF ni position GPS). */
export interface KycImageProcessor {
  process(bytes: Uint8Array): Promise<Uint8Array>;
}

/** Avis des fiches fusionnées (S8-T01) ou effacées (S9-T31). */
export interface ListingReviews {
  /** Fiches effacées : leurs avis n'ont plus de page où s'afficher. */
  removeReviews(listingIds: readonly string[]): Promise<void>;
  /** Fusion : les avis de la fiche fusionnée rejoignent la cible, notes recalculées. */
  moveReviews(sourceId: string, targetId: string): Promise<void>;
}
