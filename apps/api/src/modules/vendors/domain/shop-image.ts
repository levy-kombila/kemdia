import { VendorsError } from "./vendors-error.js";

/**
 * Logo et photo de couverture d'une boutique (S9-T12, ADR-0075). Règles pures, sans framework ni base.
 *
 *   envoi ──► en attente ──valider──► publique (remplace l'ancienne)
 *                  └──refuser (motif)──► refusée ──nouvel envoi──► en attente
 *
 * L'image publique reste en ligne pendant l'examen de la suivante.
 */
export const SHOP_IMAGE_KINDS = ["logo", "cover"] as const;
export type ShopImageKind = (typeof SHOP_IMAGE_KINDS)[number];

/** Mêmes valeurs que SHOP_IMAGE_LIMITS du contrat (vérifié par un test d'alignement). */
export const SHOP_IMAGE_RULES = {
  maxUploadBytes: 5 * 1024 * 1024,
  maxStoredBytes: 512 * 1024,
  logo: { minWidth: 200, minHeight: 200, width: 400, height: 400 },
  cover: { minWidth: 800, minHeight: 200, width: 1600, height: 400 },
} as const;

export interface ShopImageInfo {
  kind: ShopImageKind;
  live: boolean;
  sha256: string;
  reason: string | null;
  submittedAt: Date;
}
export interface ProcessedShopImage {
  bytes: Uint8Array;
  sha256: string;
}

/** Début de l'empreinte : dans l'adresse publique, il change avec l'image. */
export const versionOf = (sha256: string): string => sha256.slice(0, 16);

export const shopImageNotFound = () =>
  new VendorsError("IMAGE_BOUTIQUE_INTROUVABLE", "image introuvable");
export const shopImageChanged = () =>
  new VendorsError(
    "IMAGE_BOUTIQUE_MODIFIEE",
    "cette image a changé ou a déjà été examinée : rechargez la page",
  );

export function checkShopImageDimensions(kind: ShopImageKind, width: number, height: number): void {
  const { minWidth, minHeight } = SHOP_IMAGE_RULES[kind];
  if (width < minWidth || height < minHeight)
    throw new VendorsError(
      "IMAGE_TROP_PETITE",
      `image refusée : ${minWidth} × ${minHeight} pixels au moins`,
    );
}
