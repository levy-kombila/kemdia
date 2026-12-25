import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import sharp, { type Metadata } from "sharp";
import { IMAGE_INPUT, inImageQueue, isTooHeavy } from "../../../images/image-queue.js";
import type { AvatarProcessor } from "../application/ports.js";
import {
  AVATAR_RULES,
  checkAvatarDimensions,
  checkAvatarUpload,
  checkProcessedAvatar,
  type ProcessedAvatar,
} from "../domain/avatar.js";
import { IdentityError } from "../domain/identity-error.js";

const TIMEOUT_SECONDS = 15;

const unreadable = () =>
  new IdentityError(
    "PHOTO_INVALIDE",
    "photo refusée : fichier illisible (JPEG, PNG ou WebP attendu)",
  );
const tooBig = () =>
  new IdentityError(
    "PHOTO_INVALIDE",
    "photo refusée : image trop grande : enregistrez-la en plus petit",
  );

/**
 * Photo de profil avec sharp (libvips), S7.5-T08 : format reconnu par le contenu ET par le décodeur ; première image
 * seulement ; orientation appliquée ; carré de 256 px recadré au centre ; WebP sans AUCUNE métadonnée (sharp n'en
 * écrit pas par défaut) ; file commune à toute l'API, 15 secondes au plus chacun.
 */
@Injectable()
export class SharpAvatarProcessor implements AvatarProcessor {
  process(bytes: Uint8Array): Promise<ProcessedAvatar> {
    const format = checkAvatarUpload(bytes);
    return inImageQueue(() => this.encode(bytes, format), "avatar");
  }

  private async encode(bytes: Uint8Array, format: string): Promise<ProcessedAvatar> {
    const input = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let meta: Metadata;
    try {
      meta = await sharp(input, IMAGE_INPUT).metadata();
    } catch (error) {
      throw isPixelLimit(error) ? tooBig() : unreadable();
    }
    if (meta.format !== format || !meta.width || !meta.height) throw unreadable();
    if (isTooHeavy(meta)) throw tooBig();
    checkAvatarDimensions(meta.width, meta.height);
    try {
      const out = await sharp(input, IMAGE_INPUT)
        .rotate()
        .resize({
          width: AVATAR_RULES.side,
          height: AVATAR_RULES.side,
          fit: "cover",
          position: "centre",
        })
        .webp({ quality: 80, effort: 4 })
        .timeout({ seconds: TIMEOUT_SECONDS })
        .toBuffer();
      const avatar: ProcessedAvatar = {
        image: new Uint8Array(out),
        sha256: createHash("sha256").update(out).digest("hex"),
      };
      checkProcessedAvatar(avatar);
      return avatar;
    } catch (error) {
      if (error instanceof IdentityError) throw error;
      if (isPixelLimit(error)) throw tooBig();
      if (error instanceof Error && /timeout/i.test(error.message)) {
        throw new IdentityError("PHOTO_INVALIDE", "photo refusée : trop longue à traiter");
      }
      throw unreadable();
    }
  }
}

function isPixelLimit(error: unknown): boolean {
  return error instanceof Error && /pixel limit/i.test(error.message);
}
