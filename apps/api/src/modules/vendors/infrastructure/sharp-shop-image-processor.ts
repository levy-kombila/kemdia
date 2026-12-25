import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import sharp, { type Metadata } from "sharp";
import { IMAGE_INPUT, inImageQueue, isTooHeavy } from "../../../images/image-queue.js";
import { checkUpload } from "../../catalog/index.js";
import type { ShopImageProcessor } from "../application/ports.js";
import {
  SHOP_IMAGE_RULES,
  checkShopImageDimensions,
  type ProcessedShopImage,
  type ShopImageKind,
} from "../domain/shop-image.js";
import { VendorsError } from "../domain/vendors-error.js";

const TIMEOUT_SECONDS = 15;
const tooBig = () =>
  new VendorsError("IMAGE_TROP_GRANDE", "image trop grande : enregistrez-la en plus petit");
const unreadable = () =>
  new VendorsError("FORMAT_IMAGE_INVALIDE", "image refusée : fichier illisible, ou trop grande");

/**
 * Logo et couverture (S9-T12), même méthode que les photos de produits (ADR-0035) : format reconnu par le contenu ET
 * par le décodeur, première image seulement, WebP SANS métadonnées. Logo entier sur fond blanc (400 × 400) ;
 * couverture remplie et recadrée au centre (1600 × 400). File commune à toute l'API.
 */
@Injectable()
export class SharpShopImageProcessor implements ShopImageProcessor {
  process(kind: ShopImageKind, bytes: Uint8Array): Promise<ProcessedShopImage> {
    return inImageQueue(() => this.encode(kind, bytes));
  }

  private async encode(kind: ShopImageKind, bytes: Uint8Array): Promise<ProcessedShopImage> {
    const format = checkUpload(bytes);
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
    checkShopImageDimensions(
      kind,
      turned ? meta.height : meta.width,
      turned ? meta.width : meta.height,
    );
    const { width, height } = SHOP_IMAGE_RULES[kind];
    let output: Buffer;
    try {
      output = await sharp(input, IMAGE_INPUT)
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
