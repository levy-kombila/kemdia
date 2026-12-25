import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import sharp, { type Metadata } from "sharp";
import { IMAGE_INPUT, inImageQueue, isTooHeavy } from "../../../images/image-queue.js";
import type { BannerImageProcessor } from "../application/ports.js";
import { BannerError } from "../domain/banner-error.js";
import {
  BANNER_RULES,
  checkDimensions,
  checkUpload,
  invalidImage,
  type ProcessedBannerImage,
} from "../domain/banner.js";

const TIMEOUT_SECONDS = 15;
const unreadable = () => invalidImage("image refusée : fichier illisible, ou trop grande");
const tooBig = () => invalidImage("image trop grande : enregistrez-la en plus petit");

/**
 * Image d'une publicité (S9-T07), même méthode que les photos de produits (ADR-0035) : format reconnu par le contenu
 * ET par le décodeur, première image seulement, orientation appliquée, WebP SANS métadonnées en deux largeurs
 * (1 600 et 800 px, jamais agrandies). File commune à toute l'API ; 15 secondes au plus.
 */
@Injectable()
export class SharpBannerProcessor implements BannerImageProcessor {
  process(bytes: Uint8Array): Promise<ProcessedBannerImage> {
    const format = checkUpload(bytes);
    return inImageQueue(() => this.encode(bytes, format));
  }

  private async encode(bytes: Uint8Array, format: string): Promise<ProcessedBannerImage> {
    const input = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let meta: Metadata;
    try {
      meta = await sharp(input, IMAGE_INPUT).metadata();
    } catch {
      throw unreadable();
    }
    if (meta.format !== format || !meta.width || !meta.height) throw unreadable();
    if (isTooHeavy(meta)) throw tooBig();
    const turned = (meta.orientation ?? 1) >= 5;
    checkDimensions(turned ? meta.height : meta.width, turned ? meta.width : meta.height);
    try {
      const encode = async (source: Buffer, side: number) =>
        sharp(source, IMAGE_INPUT)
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
