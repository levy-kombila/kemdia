import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import sharp, { type Metadata } from "sharp";
import type { BannerImageProcessor } from "../application/ports.js";
import { BannerError } from "../domain/banner-error.js";
import {
  BANNER_RULES,
  checkDimensions,
  checkUpload,
  invalidImage,
  type ProcessedBannerImage,
} from "../domain/banner.js";

/** Pixels décodés au plus (≈ 40 mégapixels) : un petit fichier qui annonce une image géante est refusé avant. */
const OPTIONS = { limitInputPixels: 40_000_000, failOn: "error", pages: 1 } as const;
const TIMEOUT_SECONDS = 15;
const unreadable = () =>
  invalidImage("image refusée : fichier illisible, ou plus de 40 mégapixels");

let last: Promise<unknown> = Promise.resolve();

/**
 * Image d'une publicité (S9-T07), même méthode que les photos de produits (ADR-0035) : format reconnu par le contenu
 * ET par le décodeur, première image seulement, orientation appliquée, WebP SANS métadonnées en deux largeurs
 * (1 600 et 800 px, jamais agrandies). Un réencodage à la fois ; 15 secondes au plus.
 */
@Injectable()
export class SharpBannerProcessor implements BannerImageProcessor {
  process(bytes: Uint8Array): Promise<ProcessedBannerImage> {
    const format = checkUpload(bytes);
    const next = last.then(() => this.encode(bytes, format));
    last = next.catch(() => undefined);
    return next;
  }

  private async encode(bytes: Uint8Array, format: string): Promise<ProcessedBannerImage> {
    const input = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let meta: Metadata;
    try {
      meta = await sharp(input, OPTIONS).metadata();
    } catch {
      throw unreadable();
    }
    if (meta.format !== format || !meta.width || !meta.height) throw unreadable();
    const turned = (meta.orientation ?? 1) >= 5;
    checkDimensions(turned ? meta.height : meta.width, turned ? meta.width : meta.height);
    try {
      const encode = async (source: Buffer, side: number) =>
        sharp(source, OPTIONS)
          .rotate()
          .resize({ width: side, height: side, fit: "inside", withoutEnlargement: true })
          .webp({ quality: 80, effort: 4 })
          .timeout({ seconds: TIMEOUT_SECONDS })
          .toBuffer();
      const large = await encode(input, BANNER_RULES.largeWidth);
      const small = await encode(large, BANNER_RULES.smallWidth);
      if (Math.max(large.length, small.length) > BANNER_RULES.maxStoredBytes)
        throw invalidImage("image trop détaillée : simplifiez-la ou réduisez-la");
      return {
        large: new Uint8Array(large),
        small: new Uint8Array(small),
        sha256: createHash("sha256").update(large).digest("hex"),
      };
    } catch (error) {
      if (error instanceof BannerError) throw error;
      throw unreadable();
    }
  }
}
