import { HttpStatus } from "@nestjs/common";
import sharp, { type Metadata } from "sharp";
import { BusinessException } from "../http/business-exception.js";

/**
 * Traitement des images, commun à TOUTE l'API (S9-T13, ADR-0076) : produits, pièces d'identité, profils, publicités,
 * logos et couvertures. Le serveur n'a que 512 Mo : une image à la fois, et une attente bornée.
 */

/** JPEG ordinaire (photo de téléphone) : ≈ 50 Mo de mémoire à 40 mégapixels. Refus avant de tout décoder. */
const MAX_JPEG_PIXELS = 40_000_000;
/** JPEG progressif et PNG : le décodeur garde une grande partie de l'image (mesures du S9-T13). */
const MAX_HEAVY_PIXELS = 12_500_000;
/**
 * PNG entrelacé, et tout WebP (un WebP sans perte ne se reconnaît pas dans l'en-tête) : les plus lourds. Aucun
 * téléphone n'en fait à la prise de vue ; le site envoie les photos de produits en JPEG de 1 600 px au plus.
 */
const MAX_HEAVIEST_PIXELS = 4_000_000;
/** Images en cours ou en attente (chacune garde jusqu'à 5 Mo) : au-delà, « réessayez ». */
export const MAX_IMAGES = 5;
/** Dont photos de profil : un simple client ne doit pas bloquer les envois des vendeurs (relecture). */
export const MAX_AVATARS = 2;
/** Au-delà, le site n'attend plus la réponse : l'image est refusée sans être décodée. */
const MAX_WAIT_MS = 15_000;
const RETRY_AFTER_SECONDS = 5;

/** Options de lecture de sharp : première image seulement, fichier abîmé refusé. */
export const IMAGE_INPUT = {
  limitInputPixels: MAX_JPEG_PIXELS,
  failOn: "error",
  pages: 1,
} as const;

// Un seul fil de calcul et aucun cache entre deux images : moins de mémoire, sans changer le résultat
sharp.concurrency(1);
sharp.cache(false);

export function isTooHeavy(
  meta: Pick<Metadata, "format" | "width" | "height" | "isProgressive">,
): boolean {
  const pixels = meta.width * meta.height;
  if (meta.format === "jpeg")
    return pixels > (meta.isProgressive ? MAX_HEAVY_PIXELS : MAX_JPEG_PIXELS);
  if (meta.format === "png")
    return pixels > (meta.isProgressive ? MAX_HEAVIEST_PIXELS : MAX_HEAVY_PIXELS);
  return pixels > MAX_HEAVIEST_PIXELS;
}

const busy = () =>
  new BusinessException(
    HttpStatus.TOO_MANY_REQUESTS,
    "Beaucoup d'images en ce moment : réessayez dans quelques secondes",
    "TROP_DE_REQUETES",
    RETRY_AFTER_SECONDS,
  );

let pending = 0;
let avatars = 0;
let last: Promise<unknown> = Promise.resolve();

/** Exécute un réencodage quand son tour arrive ; file pleine ou trop lente : 429 `TROP_DE_REQUETES`. */
export function inImageQueue<T>(
  work: () => Promise<T>,
  kind: "avatar" | "shop" = "shop",
): Promise<T> {
  const avatar = kind === "avatar" ? 1 : 0;
  if (pending >= MAX_IMAGES || (avatar && avatars >= MAX_AVATARS)) return Promise.reject(busy());
  pending += 1;
  avatars += avatar;
  const since = Date.now();
  const next = last
    .then(() => {
      if (Date.now() - since > MAX_WAIT_MS) throw busy();
      return work();
    })
    .finally(() => {
      pending -= 1;
      avatars -= avatar;
    });
  last = next.catch(() => undefined);
  return next;
}
