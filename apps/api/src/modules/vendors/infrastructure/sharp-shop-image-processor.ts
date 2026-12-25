import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import sharp, { type Metadata } from "sharp";
import { checkUpload } from "../../catalog/index.js";
import type { ShopImageProcessor } from "../application/ports.js";
import {
  SHOP_IMAGE_RULES,
  checkShopImageDimensions,
  type ProcessedShopImage,
  type ShopImageKind,
} from "../domain/shop-image.js";
import { VendorsError } from "../domain/vendors-error.js";

/**
 * Pixels décodés au plus (≈ 12 mégapixels, contre 40 pour les produits) : le site réduit déjà à 1 600 px, et un petit
 * fichier qui annonce une image géante prendrait jusqu'à 250 Mo de mémoire (relecture S9-T12).
 */
const OPTIONS = { limitInputPixels: 12_500_000, failOn: "error", pages: 1 } as const;
const TIMEOUT_SECONDS = 15;
const unreadable = () =>
  new VendorsError(
    "FORMAT_IMAGE_INVALIDE",
    "image refusée : fichier illisible, ou plus de 12 mégapixels",
  );

/** Images en attente au plus : au-delà, « réessayez » (chacune garde jusqu'à 5 Mo en mémoire). */
const MAX_WAITING = 4;
let waiting = 0;
let last: Promise<unknown> = Promise.resolve();

/**
 * Logo et couverture (S9-T12), même méthode que les photos de produits (ADR-0035) : format reconnu par le contenu ET
 * par le décodeur, première image seulement, WebP SANS métadonnées. Logo entier sur fond blanc (400 × 400) ;
 * couverture remplie et recadrée au centre (1600 × 400). Un réencodage à la fois.
 */
@Injectable()
export class SharpShopImageProcessor implements ShopImageProcessor {
  process(kind: ShopImageKind, bytes: Uint8Array): Promise<ProcessedShopImage> {
    if (waiting >= MAX_WAITING)
      return Promise.reject(
        new VendorsError("BOUTIQUE_OCCUPEE", "beaucoup d'images en ce moment : réessayez"),
      );
    waiting += 1;
    const next = last
      .then(() => this.encode(kind, bytes))
      .finally(() => {
        waiting -= 1;
      });
    last = next.catch(() => undefined);
    return next;
  }

  private async encode(kind: ShopImageKind, bytes: Uint8Array): Promise<ProcessedShopImage> {
    const format = checkUpload(bytes);
    const input = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let meta: Metadata;
    try {
      meta = await sharp(input, OPTIONS).metadata();
    } catch {
      throw unreadable();
    }
    if (meta.format !== format || !meta.width || !meta.height) throw unreadable();
    const turned = (meta.orientation ?? 1) >= 5;
    checkShopImageDimensions(
      kind,
      turned ? meta.height : meta.width,
      turned ? meta.width : meta.height,
    );
    const { width, height } = SHOP_IMAGE_RULES[kind];
    let output: Buffer;
    try {
      output = await sharp(input, OPTIONS)
        .rotate()
        .resize({
          width,
          height,
          fit: kind === "logo" ? "contain" : "cover",
          background: "#ffffff",
        })
        .flatten({ background: "#ffffff" })
        .webp({ quality: 80, effort: 4 })
        .timeout({ seconds: TIMEOUT_SECONDS })
        .toBuffer();
    } catch {
      throw unreadable();
    }
    if (output.length > SHOP_IMAGE_RULES.maxStoredBytes)
      throw new VendorsError(
        "IMAGE_TROP_GRANDE",
        "image trop détaillée : choisissez-en une plus simple",
      );
    return {
      bytes: new Uint8Array(output),
      sha256: createHash("sha256").update(output).digest("hex"),
    };
  }
}
