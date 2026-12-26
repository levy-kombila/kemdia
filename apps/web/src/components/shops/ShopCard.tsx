import { BadgeCheck, MapPin } from "lucide-react";
import Link from "next/link";
import type { PublicShop } from "@kemdia/contracts";
import { shopImageSrc } from "@/lib/shop-images";
import { productCountLabel } from "@/lib/shops";
import { ShopLogo } from "./ShopLogo";

/** Carte d'une boutique dans l'annuaire (S7.5-T07) : textes affichés par React (échappés). */
export function ShopCard({
  shop,
  distance,
}: {
  shop: PublicShop;
  /** « à 1,2 km » (S9-T21) : seulement quand le client a donné sa position. */
  distance?: string | undefined;
}) {
  return (
    <Link
      prefetch={false}
      href={`/boutique/${shop.slug}`}
      className="hover:ring-brand-100 flex h-full flex-col gap-2 overflow-hidden rounded-xl bg-white p-4 transition hover:ring-4"
    >
      {shop.coverVersion && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={shopImageSrc(shop.slug, "cover", shop.coverVersion)}
          alt=""
          width={1600}
          height={400}
          loading="lazy"
          className="-mx-4 -mt-4 mb-1 aspect-[4/1] w-[calc(100%+2rem)] max-w-none object-cover"
        />
      )}
      <span className="flex items-center gap-3">
        <ShopLogo shop={shop} className="size-12 rounded-xl" />
        <span className="min-w-0 flex-1 font-bold">{shop.name}</span>
        {shop.official && (
          <span className="bg-brand-50 text-brand-800 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold">
            <BadgeCheck className="size-3.5" aria-hidden /> Boutique officielle
          </span>
        )}
      </span>
      <span className="text-ink-500 flex items-center gap-1 text-sm">
        <MapPin className="size-4 shrink-0" aria-hidden />
        {shop.city}
        {shop.neighborhood ? ` - ${shop.neighborhood}` : ""}
        {distance && <strong className="text-ink-900 ml-1 font-semibold">{distance}</strong>}
      </span>
      {shop.description && (
        <span className="text-ink-700 line-clamp-2 text-sm">{shop.description}</span>
      )}
      <span className="text-ink-500 mt-auto text-xs font-medium">
        {productCountLabel(shop.productCount)}
      </span>
    </Link>
  );
}
