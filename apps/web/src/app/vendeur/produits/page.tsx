import { ImageOff, Package } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { VendorProduct } from "@kemdia/contracts";
import { VENDOR_LOW_STOCK } from "@kemdia/contracts/constants";
import { FormAlert } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { VendorShell } from "@/components/vendor/VendorShell";
import { cn } from "@/lib/cn";
import { formatFCFA } from "@/lib/format";
import { first } from "@/lib/search-params";
import { vendorPhotoSrc } from "@/lib/vendor/images";
import { CURSOR, PRODUCT_STATUS, PRODUCT_TABS } from "@/lib/vendor/labels";
import { vendorErrorMessage, vendorNotice } from "@/lib/vendor/messages";
import { requireActiveVendor, vendorApi } from "@/lib/vendor/vendor";

export const metadata: Metadata = { title: "Mes produits" };

const PAGE_SIZE = 20;

/** Ligne du tableau (S9-T03) : sur téléphone, l'état passe sous le titre. */
function ProductRow({ product }: { product: VendorProduct }) {
  const cover = product.images[0] ? vendorPhotoSrc(product.id, product.images[0]) : null;
  const active = product.variants.filter((v) => v.isActive);
  const prices = (active.length > 0 ? active : product.variants).map((v) => v.price);
  const [min, max] = [Math.min(...prices), Math.max(...prices)];
  const stock = active.reduce((sum, v) => sum + v.stock, 0);
  // Une seule taille presque épuisée suffit : même règle que « À réapprovisionner »
  const low = product.status === "published" && active.some((v) => v.stock <= VENDOR_LOW_STOCK);
  const state = PRODUCT_STATUS[product.status];
  return (
    <tr className="hover:bg-ink-50">
      <th scope="row" className="px-3 py-3 text-left font-normal sm:px-4">
        <Link href={`/vendeur/produits/${product.id}`} className="flex items-center gap-3">
          <span className="border-ink-100 bg-ink-50 flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border sm:size-14">
            {cover ? (
              // Photo peut-être pas encore validée : relais de l'espace vendeur, jamais l'optimiseur (ADR-0035)
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cover} alt="" loading="lazy" className="size-full object-cover" />
            ) : (
              <ImageOff className="text-ink-400 size-6" aria-label="Sans photo" />
            )}
          </span>
          <span className="min-w-0">
            <span className="line-clamp-2 font-bold">{product.title}</span>
            <span className="mt-1 block md:hidden">
              <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
            </span>
          </span>
        </Link>
      </th>
      <td className="hidden px-4 py-3 md:table-cell">
        <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
      </td>
      <td className="px-3 py-3 text-right tabular-nums sm:px-4">
        {prices.length > 1 && min !== max && (
          <span className="text-ink-500 block text-xs">à partir de</span>
        )}
        {prices.length > 0 ? formatFCFA(min) : "-"}
      </td>
      <td className="px-3 py-3 text-right tabular-nums sm:px-4">
        {stock}
        {low && (
          <span className="text-brand-800 block text-xs font-semibold">
            {stock === 0 ? "épuisé" : "bas"}
          </span>
        )}
      </td>
    </tr>
  );
}

/** « Mes produits » (S6-T06) : tous, ou par statut ; du plus récent au plus ancien. */
export default async function VendorProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  // « À réapprovisionner » (S9-T03) : en ligne, presque épuisé
  const low = first(params.stock) === "bas";
  const status = low ? undefined : PRODUCT_TABS.find((s) => s === first(params.statut));
  const filter = low ? "stock=bas" : status ? `statut=${status}` : "";
  const raw = first(params.apres);
  const after = raw && CURSOR.test(raw) ? raw : undefined;
  const { token } = await requireActiveVendor(`/vendeur/produits${filter ? `?${filter}` : ""}`);
  const result = await vendorApi().products(token, {
    status,
    ...(low ? { stock: "low" as const } : {}),
    after,
    limit: PAGE_SIZE,
  });

  const tabs: { filter: string; label: string }[] = [
    { filter: "", label: "Tous" },
    ...PRODUCT_TABS.map((s) => ({ filter: `statut=${s}`, label: PRODUCT_STATUS[s].tab })),
    { filter: "stock=bas", label: "À réapprovisionner" },
  ];

  return (
    <VendorShell
      section="produits"
      menu
      title="Mes produits"
      crumbs={[{ label: "Mes produits" }]}
      notice={vendorNotice(first(params.ok))}
    >
      <nav aria-label="Statut des produits" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex gap-2">
          {tabs.map((tab) => (
            <li key={tab.label} className="shrink-0">
              <Link
                href={`/vendeur/produits${tab.filter ? `?${tab.filter}` : ""}`}
                aria-current={tab.filter === filter ? "page" : undefined}
                className={cn(
                  "inline-flex rounded-full border-2 px-4 py-1.5 text-sm font-semibold",
                  tab.filter === filter
                    ? "border-ink-900 bg-ink-900 text-white"
                    : "border-ink-200 hover:bg-ink-50 bg-white",
                )}
              >
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {!result.ok ? (
        <FormAlert>{vendorErrorMessage(result.code)}</FormAlert>
      ) : result.data.items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl bg-white px-6 py-12 text-center">
          <Package className="text-ink-400 size-10" aria-hidden />
          <p className="font-semibold">
            {after
              ? "Pas d'autre produit."
              : low
                ? "Rien à réapprovisionner : vos produits en ligne ont du stock."
                : "Aucun produit dans cette liste."}
          </p>
          {!filter && !after && (
            <Link
              href="/vendeur/produits/nouveau"
              className="bg-brand-600 hover:bg-brand-700 rounded-full px-6 py-3 font-semibold text-white"
            >
              Ajouter mon premier produit
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-xl bg-white">
            <table className="w-full text-sm">
              <caption className="sr-only">Mes produits</caption>
              <thead className="border-ink-100 text-ink-500 border-b text-left">
                <tr>
                  <th scope="col" className="px-3 py-2.5 font-medium sm:px-4">
                    Produit
                  </th>
                  <th scope="col" className="hidden px-4 py-2.5 font-medium md:table-cell">
                    État
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium sm:px-4">
                    Prix
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium sm:px-4">
                    Stock
                  </th>
                </tr>
              </thead>
              <tbody className="divide-ink-100 divide-y">
                {result.data.items.map((product) => (
                  <ProductRow key={product.id} product={product} />
                ))}
              </tbody>
            </table>
          </div>
          {result.data.nextCursor && (
            <Link
              href={`/vendeur/produits?${filter ? `${filter}&` : ""}apres=${result.data.nextCursor}`}
              className="border-ink-200 hover:bg-ink-50 inline-flex rounded-full border-2 bg-white px-5 py-2.5 text-sm font-semibold"
            >
              Produits suivants
            </Link>
          )}
        </>
      )}
    </VendorShell>
  );
}
