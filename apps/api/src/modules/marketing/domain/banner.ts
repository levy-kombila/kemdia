import { BannerError } from "./banner-error.js";

/**
 * Publicités du carrousel de l'accueil (S9-T07, ADR-0070). Règles pures, sans framework ni base.
 *
 * - Montrée si elle est publiée ET si le jour, à l'heure de Libreville, est entre ses deux dates (comprises).
 * - Avec image : l'image seule est montrée (elle porte déjà son texte), le titre est lu à sa place par les lecteurs
 *   d'écran. Sans image : titre, texte et bouton sur les couleurs du thème.
 * - Le lien reste sur le site : une publicité ne peut envoyer personne ailleurs.
 */
export const BANNER_THEMES = [
  "christmas",
  "new_year",
  "independence",
  "sales",
  "announcement",
] as const;
export type BannerTheme = (typeof BANNER_THEMES)[number];

/** Mêmes valeurs que BANNER_LIMITS du contrat (vérifié par un test d'alignement ; doublées en SQL). */
export const BANNER_RULES = {
  titleMin: 3,
  titleMax: 60,
  subtitleMax: 120,
  buttonMax: 24,
  linkMax: 200,
  maxBanners: 30,
  maxVisible: 5,
  maxUploadBytes: 5 * 1024 * 1024,
  minWidth: 600,
  minHeight: 300,
  largeWidth: 1600,
  smallWidth: 800,
  maxStoredBytes: 1024 * 1024,
} as const;

export interface BannerContent {
  title: string;
  subtitle: string | null;
  buttonLabel: string | null;
  link: string | null;
  theme: BannerTheme;
  /** Jour « AAAA-MM-JJ », compris ; `null` : sans limite */
  startsOn: string | null;
  endsOn: string | null;
  published: boolean;
}

export interface Banner extends BannerContent {
  id: string;
  imageVersion: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type ImageSize = "large" | "small";
export interface ProcessedBannerImage {
  large: Uint8Array;
  small: Uint8Array;
  sha256: string;
}

const invalid = (message: string) => new BannerError("PUBLICITE_INVALIDE", message);
export const invalidImage = (message: string) =>
  new BannerError("IMAGE_PUBLICITE_INVALIDE", message);
export const unknownBanner = () =>
  new BannerError("PUBLICITE_INTROUVABLE", "publicité introuvable");

/** Caractères de contrôle et inversions du sens d'écriture : refusés dans les textes affichés à tous. */
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/;
/**
 * Chemin simple (lettres, chiffres, « - », « _ »), puis paramètres. Ni « // », ni « . » ou « .. », ni « % » dans le
 * chemin : « /.//autre-site » deviendrait « //autre-site » dans un navigateur (relecture S9-T07).
 */
const LINK = /^\/(?:[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\/?)?(?:[?#][!-[\]-~]*)?$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function text(value: string | null, max: number, name: string): string | null {
  const clean = value?.trim() ?? "";
  if (!clean) return null;
  if ([...clean].length > max) throw invalid(`${name} : ${max} caractères au plus`);
  if (CONTROL.test(clean)) throw invalid(`${name} : caractères interdits`);
  return clean;
}

function day(value: string | null): string | null {
  if (!value) return null;
  const date = DAY.test(value) ? new Date(`${value}T00:00:00Z`) : null;
  // « 2026-02-31 » deviendrait le 3 mars : refusé ; années bornées (PostgreSQL n'a pas d'année 0)
  if (
    !date ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value ||
    value < "2020" ||
    value >= "2100"
  )
    throw invalid("date invalide");
  return value;
}

/** Vérifie et nettoie ce que l'équipe a saisi. */
export function checkContent(input: BannerContent): BannerContent {
  const title = text(input.title, BANNER_RULES.titleMax, "titre");
  if (!title || [...title].length < BANNER_RULES.titleMin)
    throw invalid(`titre : ${BANNER_RULES.titleMin} à ${BANNER_RULES.titleMax} caractères`);
  const link = input.link?.trim() || null;
  if (link && (link.length > BANNER_RULES.linkMax || !LINK.test(link)))
    throw invalid("lien : une page de Kemdia, commençant par « / » (ex. /promotions)");
  const buttonLabel = text(input.buttonLabel, BANNER_RULES.buttonMax, "bouton");
  if (buttonLabel && !link) throw invalid("un bouton a besoin d'un lien");
  const startsOn = day(input.startsOn);
  const endsOn = day(input.endsOn);
  if (startsOn && endsOn && startsOn > endsOn)
    throw invalid("la date de fin est avant la date de début");
  return {
    title,
    subtitle: text(input.subtitle, BANNER_RULES.subtitleMax, "texte"),
    buttonLabel,
    link,
    theme: input.theme,
    startsOn,
    endsOn,
    published: input.published,
  };
}

/** Le jour qu'il est à Libreville (UTC+1 toute l'année). */
export function libreville(now: Date): string {
  return new Date(now.getTime() + 60 * 60_000).toISOString().slice(0, 10);
}

export type BannerState = "draft" | "scheduled" | "live" | "ended";

export function stateOf(banner: BannerContent, now: Date): BannerState {
  if (!banner.published) return "draft";
  const today = libreville(now);
  if (banner.endsOn && banner.endsOn < today) return "ended";
  if (banner.startsOn && banner.startsOn > today) return "scheduled";
  return "live";
}

/** Celles à montrer maintenant : les plus récentes d'abord, 5 au plus. */
export function visibleBanners(banners: readonly Banner[], now: Date): Banner[] {
  return banners
    .filter((b) => stateOf(b, now) === "live")
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id))
    .slice(0, BANNER_RULES.maxVisible);
}

/** Format d'après les premiers octets ; un fichier HTML ou SVG renommé en .jpg est refusé avant d'être décodé. */
export function sniffFormat(bytes: Uint8Array): "jpeg" | "png" | "webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return "jpeg";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= 8 && png.every((b, i) => bytes[i] === b)) return "png";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  return bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP" ? "webp" : null;
}

export function checkUpload(bytes: Uint8Array): "jpeg" | "png" | "webp" {
  if (bytes.length > BANNER_RULES.maxUploadBytes)
    throw invalidImage("image refusée : 5 Mo au plus");
  const format = sniffFormat(bytes);
  if (!format) throw invalidImage("image refusée : JPEG, PNG ou WebP attendu");
  return format;
}

export function checkDimensions(width: number, height: number): void {
  if (width < BANNER_RULES.minWidth || height < BANNER_RULES.minHeight)
    throw invalidImage(
      `image trop petite : ${BANNER_RULES.minWidth} × ${BANNER_RULES.minHeight} pixels au moins`,
    );
}
