import type { ShopImageKind } from "@kemdia/contracts/constants";

/**
 * Adresse publique du logo ou de la couverture d'une boutique (S9-T12) : « /images/s/<boutique>/logo-<version>.webp ».
 * La version change avec l'image : une nouvelle image n'est jamais cachée par l'ancienne.
 */
export const shopImageSrc = (slug: string, kind: ShopImageKind, version: string): string =>
  `/images/s/${slug}/${kind}-${version}.webp`;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FILE = /^(logo|cover)-[0-9a-f]{16}\.webp$/;

export function parseShopImage(
  slug: string,
  file: string,
): { slug: string; kind: ShopImageKind } | null {
  const match = FILE.exec(file);
  return match && slug.length <= 80 && SLUG.test(slug)
    ? { slug, kind: match[1] as ShopImageKind }
    : null;
}
