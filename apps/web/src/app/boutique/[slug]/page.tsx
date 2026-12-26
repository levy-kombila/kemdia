import { mapHref } from "@/lib/geo";
import { BadgeCheck, ExternalLink, MapPin } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/catalog/Breadcrumbs";
import { CatalogView } from "@/components/catalog/CatalogView";
import { ShareButtons } from "@/components/product/ShareButtons";
import { FollowButton } from "@/components/shops/FollowButton";
import { ShopLogo } from "@/components/shops/ShopLogo";
import { getShop } from "@/lib/catalog";
import { sessionToken } from "@/lib/orders/orders";
import { vendorApi } from "@/lib/vendor/vendor";
import { shopImageSrc } from "@/lib/shop-images";
import { productCountLabel, sellingSince } from "@/lib/shops";
import { SITE, shopUrl } from "@/lib/site";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = await getShop((await params).slug);
  if (!shop) return { title: "Boutique introuvable" };
  const title = `${shop.name} — boutique à ${shop.city}`;
  const description = shop.description.slice(0, 160) || `Les produits de ${shop.name} sur Kemdia.`;
  return {
    title,
    description,
    alternates: { canonical: `/boutique/${shop.slug}` },
    // Aperçu du lien partagé par le vendeur (WhatsApp, Facebook)
    openGraph: {
      type: "website",
      url: `/boutique/${shop.slug}`,
      title,
      description,
      siteName: SITE.name,
      locale: SITE.locale,
    },
  };
}

/**
 * Page publique d'une boutique (S7.5-T07, ADR-0054) : nom, ville, quartier, description, date d'arrivée, puis ses
 * produits avec SON prix (tri, filtres et pages comme une catégorie). Jamais de téléphone : les achats passent par
 * Kemdia. Boutique inconnue, en attente ou suspendue : 404.
 */
export default async function ShopPage({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const shop = await getShop(slug);
  if (!shop) notFound();
  // Session présente : suit-il déjà cette boutique ? Une panne ici n'empêche pas de voir la page
  const token = shop.official ? null : await sessionToken();
  const follow = token ? await vendorApi().shopFollow(token, shop.slug) : null;

  return (
    <div className="container-page space-y-3 py-4">
      <Breadcrumbs items={[{ label: "Boutiques", href: "/boutiques" }, { label: shop.name }]} />
      <header className="overflow-hidden rounded-xl bg-white">
        {shop.coverVersion && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shopImageSrc(shop.slug, "cover", shop.coverVersion)}
            alt=""
            width={1600}
            height={400}
            fetchPriority="high"
            className="aspect-[4/1] w-full object-cover"
          />
        )}
        <div className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-start">
          <ShopLogo shop={shop} className="size-20 rounded-2xl sm:size-24" />
          <div className="min-w-0 flex-1 space-y-2">
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold sm:text-3xl">
              {shop.name}
              {shop.official && (
                <span className="bg-brand-50 text-brand-800 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold">
                  <BadgeCheck className="size-4" aria-hidden /> Boutique officielle
                </span>
              )}
            </h1>
            <p className="text-ink-500 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" aria-hidden />
                {shop.city}
                {shop.neighborhood ? ` — ${shop.neighborhood}` : ""}
              </span>
              <span>{sellingSince(shop.since)}</span>
              <span>{productCountLabel(shop.productCount)}</span>
            </p>
            {(shop.landmark || shop.position) && (
              <p className="text-ink-700 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                {shop.landmark && <span>Repère : {shop.landmark}</span>}
                {shop.position && (
                  <a
                    href={mapHref(shop.position)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand-700 inline-flex items-center gap-1 font-semibold underline"
                  >
                    Voir sur la carte <ExternalLink className="size-4" aria-hidden />
                  </a>
                )}
              </p>
            )}
            {shop.description && (
              <p className="text-ink-700 max-w-3xl whitespace-pre-line text-sm">
                {shop.description}
              </p>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              {!shop.official && (
                <FollowButton
                  slug={shop.slug}
                  shopName={shop.name}
                  following={follow?.ok ? follow.data.following : false}
                />
              )}
              <ShareButtons url={shopUrl(shop.slug)} title={`Boutique ${shop.name}`} />
            </div>
          </div>
        </div>
      </header>
      <CatalogView
        basePath={`/boutique/${shop.slug}`}
        query={{ shop: shop.slug }}
        searchParams={sp}
        emptyState={
          <p className="text-ink-500 rounded-xl bg-white px-5 py-10 text-center">
            Cette boutique n&apos;a pas encore de produit en vente.
          </p>
        }
      />
    </div>
  );
}
