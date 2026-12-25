import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { fetchVendorImage } from "@/lib/catalog/api-vendor-image";
import { parseVendorImageFile } from "@/lib/catalog/vendor-image";
import { catalogSource } from "@/lib/config/server-config";

const VENDOR_PHOTOS = "/images/v/";

/**
 * Octets d'une image « /images/… » : photo d'un vendeur demandée à l'API (S9-T11 ; avant, l'aperçu d'un vrai produit
 * n'avait pas de photo), sinon fichier du dossier public/.
 */
async function imageBytes(src: string, size: number): Promise<Uint8Array | null> {
  if (!src.startsWith(VENDOR_PHOTOS)) return readFile(path.join(process.cwd(), "public", src));
  const wanted = parseVendorImageFile(src.slice(VENDOR_PHOTOS.length));
  if (!wanted) return null;
  const result = await fetchVendorImage(
    catalogSource(),
    wanted.imageId,
    size <= 480 ? "small" : "large",
    null,
  );
  return result.status === 200 ? result.bytes : null;
}

/**
 * Charge une image (dossier public/ ou photo d'un vendeur) et la convertit en PNG (data URL) pour le générateur d'aperçus,
 * qui ne lit pas le WebP. Seuls les chemins « /images/… » sans « .. » sont acceptés.
 */
export async function publicImageAsPng(
  src: string | undefined,
  size: number,
): Promise<string | null> {
  if (!src || !src.startsWith("/images/") || src.includes("..")) return null;
  try {
    const file = await imageBytes(src, size);
    if (!file) return null;
    const png = await sharp(file)
      .resize(size, size, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .flatten({ background: "#ffffff" })
      .png()
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

/**
 * Polices Archivo (graisses 600 et 800) pour les aperçus. Le générateur ne lit pas le WOFF2 ni les polices variables :
 * on lit deux fichiers WOFF statiques de public/fonts, copiés dans l'image Docker (S9-T11 : lus dans node_modules, ils
 * manquaient en production et les aperçus perdaient la police de Kemdia).
 */
export async function ogFonts() {
  const dir = path.join(process.cwd(), "public/fonts");
  try {
    const [semi, bold] = await Promise.all([
      readFile(path.join(dir, "archivo-latin-600-normal.woff")),
      readFile(path.join(dir, "archivo-latin-800-normal.woff")),
    ]);
    return [
      { name: "Archivo", data: semi, weight: 600 as const, style: "normal" as const },
      { name: "Archivo", data: bold, weight: 800 as const, style: "normal" as const },
    ];
  } catch {
    return undefined; // police par défaut du générateur
  }
}

const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
/** 148000 → « 148 000 » avec des espaces ordinaires (le générateur affiche mal les espaces fines). */
export const ogAmount = (n: number) => nf.format(Math.round(n)).replace(/\s/g, " ");

const PREVIEW_TTL_MS = 5 * 60_000;
const MAX_PREVIEWS = 50;
const previews = new Map<string, { expires: number; png: Promise<ArrayBuffer | null> }>();
let queue: Promise<unknown> = Promise.resolve();

/**
 * Aperçu gardé 5 minutes en mémoire (50 au plus) et fabriqué un seul à la fois (S9-T11) : un robot qui en demande
 * beaucoup ne remplit pas la mémoire du serveur. Court exprès : une photo retirée par l'équipe disparaît vite.
 * `make` rend `null` si la page n'existe pas : 404. Un échec n'est pas gardé.
 */
export async function previewResponse(
  key: string,
  make: () => Promise<Response | null>,
  now = Date.now(),
): Promise<Response> {
  let kept = previews.get(key);
  if (!kept || kept.expires <= now) {
    const png = queue.then(async () => (await make())?.arrayBuffer() ?? null);
    queue = png.catch(() => undefined);
    previews.delete(key);
    if (previews.size >= MAX_PREVIEWS) previews.delete(previews.keys().next().value!);
    kept = { expires: now + PREVIEW_TTL_MS, png };
    previews.set(key, kept);
    const mine = kept;
    png.catch(() => {
      if (previews.get(key) === mine) previews.delete(key);
    });
  }
  const png = await kept.png;
  if (!png) return new Response(null, { status: 404 });
  return new Response(png, {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=300" },
  });
}
