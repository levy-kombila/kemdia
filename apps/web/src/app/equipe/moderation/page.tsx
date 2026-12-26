import { ImageOff, Tags } from "lucide-react";
import { STRONG_DISCOUNT_PERCENT } from "@kemdia/contracts/constants";
import type { ModerationProduct } from "@kemdia/contracts";
import type { Metadata } from "next";
import Link from "next/link";
import { StaffShell, StatusBadge } from "@/components/staff/StaffShell";
import { FormAlert } from "@/components/ui/Field";
import { cn } from "@/lib/cn";
import { formatDateTime, formatFCFA } from "@/lib/format";
import { first } from "@/lib/search-params";
import { CURSOR, MODERATION_TABS, PRODUCT_STATUS, type ModerationTab } from "@/lib/staff/labels";
import { staffErrorMessage, staffNotice } from "@/lib/staff/messages";
import { staffImageSrc, strongDiscountOf } from "@/lib/staff/moderation-view";
import { requireVerifiedStaff, staffApi } from "@/lib/staff/staff";

export const metadata: Metadata = { title: "Modération" };

const PAGE_SIZE = 20;

/** Ligne du tableau (S9-T03) : sur téléphone, l'état passe sous le titre. */
function ProductRow({ product }: { product: ModerationProduct }) {
  const cover = product.images[0] ? staffImageSrc(product.id, product.images[0]) : null;
  const discount = strongDiscountOf(product.variants);
  const prices = product.variants.map((v) => v.price);
  const state = PRODUCT_STATUS[product.status];
  const badges = (
    <span className="flex flex-wrap gap-1">
      <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
      {discount !== null && <StatusBadge tone="bad">Remise -{discount} % à vérifier</StatusBadge>}
    </span>
  );
  return (
    <tr className="hover:bg-ink-50">
      <th scope="row" className="px-3 py-3 text-left font-normal sm:px-4">
        <Link href={`/equipe/moderation/${product.id}`} className="flex items-center gap-3">
          <span className="border-ink-100 bg-ink-50 flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border sm:size-14">
            {cover ? (
              // Photo pas encore validée : relais de l'équipe, jamais l'optimiseur de Next.js (ADR-0035)
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cover} alt="" loading="lazy" className="size-full object-cover" />
            ) : (
              <ImageOff className="text-ink-400 size-6" aria-label="Sans photo" />
            )}
          </span>
          <span className="min-w-0">
            <span className="line-clamp-2 font-bold">{product.title}</span>
            <span className="text-ink-500 block">{product.shop?.name ?? "Boutique inconnue"}</span>
            {product.submittedAt && (
              <span className="text-ink-500 block text-xs lg:hidden">
                Envoyé le {formatDateTime(product.submittedAt)}
              </span>
            )}
            <span className="mt-1 block md:hidden">{badges}</span>
          </span>
        </Link>
      </th>
      <td className="hidden px-4 py-3 md:table-cell">{badges}</td>
      <td className="text-ink-500 hidden px-4 py-3 lg:table-cell">
        {product.submittedAt ? formatDateTime(product.submittedAt) : "-"}
      </td>
      <td className="px-3 py-3 text-right tabular-nums sm:px-4">
        {new Set(prices).size > 1 && (
          <span className="text-ink-500 block text-xs">à partir de</span>
        )}
        {prices.length > 0 ? formatFCFA(Math.min(...prices)) : "-"}
      </td>
    </tr>
  );
}

/** File de modération des produits des vendeurs (S6-T02, BR-003) : la demande la plus ancienne d'abord. */
export default async function ModerationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const current: ModerationTab =
    MODERATION_TABS.find((t) => t.key === first(params.statut)) ?? MODERATION_TABS[0];
  const raw = first(params.apres);
  const after = raw && CURSOR.test(raw) ? raw : undefined;
  const { account, token } = await requireVerifiedStaff(
    current.key === "pending" ? "/equipe/moderation" : `/equipe/moderation?statut=${current.key}`,
    "catalog",
  );
  const result = await staffApi().moderationQueue(token, {
    ...current.query,
    after,
    limit: PAGE_SIZE,
  });

  return (
    <StaffShell
      section="moderation"
      roles={account.roles}
      title="Modération des produits"
      crumbs={[{ label: "Modération" }]}
      notice={staffNotice(first(params.ok))}
    >
      <nav aria-label="Statut des produits" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex gap-2">
          {MODERATION_TABS.map((tab) => (
            <li key={tab.key} className="shrink-0">
              <Link
                href={`/equipe/moderation?statut=${tab.key}`}
                aria-current={tab.key === current.key ? "page" : undefined}
                className={cn(
                  "inline-flex rounded-full border-2 px-4 py-1.5 text-sm font-semibold",
                  tab.key === current.key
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

      {current.key === "remises" && (
        <p className="text-ink-700 text-sm">
          Produits en ligne avec une remise de {STRONG_DISCOUNT_PERCENT} % ou plus. Vérifiez que le
          prix barré a vraiment été pratiqué. S&apos;il est faux, appelez le vendeur ou retirez son
          offre depuis la fiche produit.
        </p>
      )}

      {!result.ok ? (
        <FormAlert>{staffErrorMessage(result.code)}</FormAlert>
      ) : result.data.items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl bg-white px-6 py-12 text-center">
          <Tags className="text-ink-400 size-10" aria-hidden />
          <p className="font-semibold">
            {current.key === "pending" && !after
              ? "Rien à modérer pour le moment."
              : "Aucun produit dans cette liste."}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-xl bg-white">
            <table className="w-full text-sm">
              <caption className="sr-only">Produits des vendeurs</caption>
              <thead className="border-ink-100 text-ink-500 border-b text-left">
                <tr>
                  <th scope="col" className="px-3 py-2.5 font-medium sm:px-4">
                    Produit
                  </th>
                  <th scope="col" className="hidden px-4 py-2.5 font-medium md:table-cell">
                    État
                  </th>
                  <th scope="col" className="hidden px-4 py-2.5 font-medium lg:table-cell">
                    Envoyé le
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium sm:px-4">
                    Prix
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
              href={`/equipe/moderation?statut=${current.key}&apres=${result.data.nextCursor}`}
              className="border-ink-200 hover:bg-ink-50 inline-flex rounded-full border-2 bg-white px-5 py-2.5 text-sm font-semibold"
            >
              Produits suivants
            </Link>
          )}
        </>
      )}
    </StaffShell>
  );
}
