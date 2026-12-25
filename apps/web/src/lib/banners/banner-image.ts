/**
 * Adresse publique de l'image d'une publicité (S9-T07) : « /images/b/<id>-<version>.webp », ou « …-800.webp » pour
 * la petite. La version change avec l'image : une nouvelle image n'est jamais cachée par l'ancienne.
 */
export const bannerImageSrc = (id: string, version: string, small = false): string =>
  `/images/b/${id}-${version}${small ? "-800" : ""}.webp`;

const FILE =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-[0-9a-f]{16}(-800)?\.webp$/;

export function parseBannerImageFile(file: string): { id: string; size: "large" | "small" } | null {
  const match = FILE.exec(file);
  return match ? { id: match[1]!, size: match[2] ? "small" : "large" } : null;
}
