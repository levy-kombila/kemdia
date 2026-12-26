import { Store } from "lucide-react";
import type { PublicShop } from "@kemdia/contracts";
import { shopImageSrc } from "@/lib/shop-images";

/** Logo d'une boutique (S9-T12) ; sans logo : un pictogramme. Le nom est toujours écrit à côté : `alt` vide. */
export function ShopLogo({
  shop,
  className,
}: {
  shop: Pick<PublicShop, "slug" | "logoVersion">;
  className: string;
}) {
  return shop.logoVersion ? (
    // Déjà réencodé à la bonne taille par l'API : pas d'optimiseur (il le garderait 24 h, même retiré)
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={shopImageSrc(shop.slug, "logo", shop.logoVersion)}
      alt=""
      width={400}
      height={400}
      loading="lazy"
      className={`border-ink-100 shrink-0 border bg-white object-contain ${className}`}
    />
  ) : (
    <span
      aria-hidden
      className={`bg-brand-50 text-brand-600 border-ink-100 grid shrink-0 place-items-center border ${className}`}
    >
      <Store className="size-1/2" />
    </span>
  );
}
