import { Store } from "lucide-react";
import { SHOP_STATUSES, type ShopStatus } from "@kemdia/contracts/constants";
import type { AdminShop } from "@kemdia/contracts";
import type { Metadata } from "next";
import Link from "next/link";
import { PendingShopImages } from "@/components/staff/PendingShopImages";
import { StaffShell, StatusBadge } from "@/components/staff/StaffShell";
import { FormAlert } from "@/components/ui/Field";
import { formatDateTime } from "@/lib/format";
import { first } from "@/lib/search-params";
import { CURSOR, SHOP_STATUS } from "@/lib/staff/labels";
import { staffErrorFromParam, staffErrorMessage, staffNotice } from "@/lib/staff/messages";
import { requireVerifiedStaff, staffApi } from "@/lib/staff/staff";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Boutiques" };

const PAGE_SIZE = 20;

/** Ligne du tableau (S9-T03) : sur téléphone, l'état, le lieu et la date passent sous le nom. */
function ShopRow({ shop }: { shop: AdminShop }) {
  const state = SHOP_STATUS[shop.status];
  const place = shop.neighborhood ? `${shop.city} - ${shop.neighborhood}` : shop.city;
  return (
    <tr className="hover:bg-ink-50">
      <th scope="row" className="px-3 py-3 text-left font-normal sm:px-4">
        <Link href={`/equipe/boutiques/${shop.id}`} className="block">
          <span className="text-brand-700 font-bold underline">{shop.name}</span>
          <span className="text-ink-500 block sm:hidden">{place}</span>
          <span className="text-ink-500 block md:hidden">
            Demande du {formatDateTime(shop.submittedAt)}
          </span>
          <span className="mt-1 block md:hidden">
            <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
          </span>
        </Link>
      </th>
      <td className="hidden px-4 py-3 md:table-cell">
        <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
      </td>
      <td className="hidden px-4 py-3 sm:table-cell">{place}</td>
      <td className="text-ink-500 hidden px-4 py-3 md:table-cell">
        {formatDateTime(shop.submittedAt)}
      </td>
    </tr>
  );
}

/** Boutiques des vendeurs (S6-T01, administrateurs) : demandes à examiner d'abord, de la plus ancienne à la plus récente. */
export default async function ShopsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const status: ShopStatus = SHOP_STATUSES.find((s) => s === first(params.statut)) ?? "pending";
  const raw = first(params.apres);
  const after = raw && CURSOR.test(raw) ? raw : undefined;
  const { account, token } = await requireVerifiedStaff(
    status === "pending" ? "/equipe/boutiques" : `/equipe/boutiques?statut=${status}`,
    "catalog",
  );
  const [result, images] = await Promise.all([
    staffApi().shops(token, { status, after, limit: PAGE_SIZE }),
    staffApi().pendingShopImages(token),
  ]);

  return (
    <StaffShell
      section="boutiques"
      roles={account.roles}
      title="Boutiques"
      crumbs={[{ label: "Boutiques" }]}
      notice={staffNotice(first(params.ok))}
      error={staffErrorFromParam(first(params.erreur))}
    >
      {images.ok ? (
        <PendingShopImages items={images.data.items} />
      ) : (
        <FormAlert>{staffErrorMessage(images.code)}</FormAlert>
      )}
      <nav aria-label="Statut des boutiques" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex gap-2">
          {SHOP_STATUSES.map((s) => (
            <li key={s} className="shrink-0">
              <Link
                href={`/equipe/boutiques?statut=${s}`}
                aria-current={s === status ? "page" : undefined}
                className={cn(
                  "inline-flex rounded-full border-2 px-4 py-1.5 text-sm font-semibold",
                  s === status
                    ? "border-ink-900 bg-ink-900 text-white"
                    : "border-ink-200 hover:bg-ink-50 bg-white",
                )}
              >
                {SHOP_STATUS[s].tab}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {!result.ok ? (
        <FormAlert>{staffErrorMessage(result.code)}</FormAlert>
      ) : result.data.items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl bg-white px-6 py-12 text-center">
          <Store className="text-ink-400 size-10" aria-hidden />
          <p className="font-semibold">
            {after ? "Pas d'autre boutique." : "Aucune boutique dans cette liste."}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-xl bg-white">
            <table className="w-full text-sm">
              <caption className="sr-only">Boutiques</caption>
              <thead className="border-ink-100 text-ink-500 border-b text-left">
                <tr>
                  <th scope="col" className="px-3 py-2.5 font-medium sm:px-4">
                    Boutique
                  </th>
                  <th scope="col" className="hidden px-4 py-2.5 font-medium md:table-cell">
                    État
                  </th>
                  <th scope="col" className="hidden px-4 py-2.5 font-medium sm:table-cell">
                    Lieu
                  </th>
                  <th scope="col" className="hidden px-4 py-2.5 font-medium md:table-cell">
                    Demande du
                  </th>
                </tr>
              </thead>
              <tbody className="divide-ink-100 divide-y">
                {result.data.items.map((shop) => (
                  <ShopRow key={shop.id} shop={shop} />
                ))}
              </tbody>
            </table>
          </div>
          {result.data.nextCursor && (
            <Link
              href={`/equipe/boutiques?statut=${status}&apres=${result.data.nextCursor}`}
              className="border-ink-200 hover:bg-ink-50 inline-flex rounded-full border-2 bg-white px-5 py-2.5 text-sm font-semibold"
            >
              Boutiques suivantes
            </Link>
          )}
        </>
      )}
    </StaffShell>
  );
}
