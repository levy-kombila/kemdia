import { formatPosition } from "@/lib/geo";
import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ShopPromotion } from "@/components/vendor/ShopPromotion";
import { ShopImages } from "@/components/vendor/ShopImages";
import { ShopProfileForm } from "@/components/vendor/ShopProfileForm";
import { VendorShell } from "@/components/vendor/VendorShell";
import { FormAlert } from "@/components/ui/Field";
import { first } from "@/lib/search-params";
import { vendorErrorFromParam, vendorErrorMessage, vendorNotice } from "@/lib/vendor/messages";
import { requireActiveVendor, vendorApi } from "@/lib/vendor/vendor";

export const metadata: Metadata = { title: "Ma boutique" };

/**
 * « Ma boutique » (S7.5-T07, ADR-0054) : ville, quartier et description, modifiables sans nouvel examen ; lien vers la
 * page publique. Le nom et le mobile ne changent pas ici.
 */
export default async function VendorShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { shop, token } = await requireActiveVendor("/vendeur/boutique");
  const [images, followers] = await Promise.all([
    vendorApi().shopImages(token),
    vendorApi().shopFollowers(token),
  ]);
  return (
    <VendorShell
      section="boutique"
      menu
      title="Ma boutique"
      crumbs={[{ label: "Ma boutique" }]}
      notice={vendorNotice(first(params.ok))}
      error={vendorErrorFromParam(first(params.erreur))}
    >
      <section className="space-y-2 rounded-xl bg-white p-5 text-sm">
        <p>
          <strong className="text-base">{shop.name}</strong>
        </p>
        <p className="text-ink-500">
          Le nom de la boutique ne se change pas ici : contactez l&apos;équipe Kemdia.
        </p>
        {followers.ok && (
          <p className="font-semibold">
            {followers.data.count === 0
              ? "Aucun client ne suit encore votre boutique. Partagez son lien : ils recevront vos nouveautés."
              : `${followers.data.count} client${followers.data.count > 1 ? "s suivent" : " suit"} votre boutique.`}
          </p>
        )}
        <Link
          href={`/boutique/${shop.slug}`}
          className="text-brand-700 inline-flex items-center gap-1 font-semibold underline"
        >
          Voir ma page publique <ExternalLink className="size-4" aria-hidden />
        </Link>
      </section>
      {images.ok ? (
        <ShopImages images={images.data} />
      ) : (
        <FormAlert>{vendorErrorMessage(images.code)}</FormAlert>
      )}
      <ShopPromotion name={shop.name} slug={shop.slug} />
      <ShopProfileForm
        initial={{
          city: shop.city,
          neighborhood: shop.neighborhood ?? "",
          landmark: shop.landmark ?? "",
          position: shop.position ? formatPosition(shop.position) : "",
          description: shop.description,
        }}
      />
    </VendorShell>
  );
}
