import type { Banner, ImageSize, ProcessedBannerImage } from "../domain/banner.js";

export const BANNER_REPOSITORY = Symbol("BannerRepository");
export const BANNER_IMAGES = Symbol("BannerImageProcessor");
export const MARKETING_TRANSACTION = Symbol("MarketingTransaction");

/** Publicités (schéma `marketing`) ; les écritures rejoignent la transaction en cours. */
export interface BannerRepository {
  /** Toutes (30 au plus), les plus récentes d'abord, sans les octets des images. */
  list(): Promise<Banner[]>;
  /** Verrouille la ligne jusqu'à la fin de la transaction. */
  lock(id: string): Promise<Banner | null>;
  find(id: string): Promise<Banner | null>;
  /** Verrou commun aux créations : le plafond ne peut pas être dépassé par deux envois simultanés. */
  countForCreation(): Promise<number>;
  create(banner: Banner): Promise<void>;
  update(banner: Banner): Promise<void>;
  remove(id: string): Promise<void>;
  saveImage(id: string, image: ProcessedBannerImage | null): Promise<void>;
  /** Empreinte de l'image, sans lire ses octets. */
  imageHash(id: string): Promise<string | null>;
  image(id: string, size: ImageSize): Promise<Uint8Array | null>;
}

export interface BannerImageProcessor {
  process(bytes: Uint8Array): Promise<ProcessedBannerImage>;
}

export interface MarketingTransaction {
  run<T>(work: () => Promise<T>): Promise<T>;
}
