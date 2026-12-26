import { Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/catalog/Breadcrumbs";
import { FollowButton } from "@/components/shops/FollowButton";
import { ShopLogo } from "@/components/shops/ShopLogo";
import { FormAlert } from "@/components/ui/Field";
import { followEmailsAction } from "@/lib/follows/actions";
import { followMessage } from "@/lib/follows/messages";
import { requireAccount, sessionToken } from "@/lib/orders/orders";
import { first } from "@/lib/search-params";
import { vendorApi } from "@/lib/vendor/vendor";

export const metadata: Metadata = { title: "Mes boutiques suivies", robots: { index: false } };

/** Boutiques suivies et réglage de l'e-mail des nouveautés (S9-T17, ADR-0080). */
export default async function FollowedShopsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAccount("/compte/boutiques");
  const params = await searchParams;
  const result = await vendorApi().followedShops((await sessionToken())!);
  return (
    <div className="container-page py-6">
      <Breadcrumbs
        items={[{ label: "Mon compte", href: "/compte" }, { label: "Mes boutiques suivies" }]}
      />
      <div className="mx-auto max-w-2xl space-y-3">
        <h1 className="text-2xl font-extrabold sm:text-3xl">Mes boutiques suivies</h1>
        {first(params.erreur) && <FormAlert>{followMessage("INDISPONIBLE")}</FormAlert>}
        {first(params.ok) && <FormAlert tone="info">Votre choix est enregistré.</FormAlert>}
        {!result.ok ? (
          <FormAlert>{followMessage(result.code)}</FormAlert>
        ) : result.data.items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl bg-white px-6 py-14 text-center">
            <Store className="text-ink-400 size-12" aria-hidden />
            <p className="font-semibold">Vous ne suivez pas encore de boutique.</p>
            <p className="text-ink-500 text-sm">
              Ouvrez une boutique, puis touchez « Suivre » pour recevoir ses nouveautés.
            </p>
            <Link
              href="/boutiques"
              className="bg-brand-600 hover:bg-brand-700 mt-2 rounded-full px-6 py-3 font-semibold text-white"
            >
              Voir les boutiques
            </Link>
          </div>
        ) : (
          <>
            <section aria-labelledby="nouveautes" className="space-y-3 rounded-xl bg-white p-5">
              <h2 id="nouveautes" className="font-bold">
                Nouveautés par e-mail
              </h2>
              <p className="text-ink-700 text-sm">
                {result.data.emails
                  ? "Vous recevez les nouveautés de ces boutiques, un e-mail par semaine au plus."
                  : "Vous ne recevez pas les nouveautés de ces boutiques."}
              </p>
              <form action={followEmailsAction}>
                <input type="hidden" name="emails" value={result.data.emails ? "non" : "oui"} />
                <button
                  type="submit"
                  className="border-ink-200 hover:border-ink-900 h-10 rounded-full border bg-white px-4 text-sm font-semibold"
                >
                  {result.data.emails ? "Ne plus recevoir ces e-mails" : "Recevoir ces e-mails"}
                </button>
              </form>
            </section>
            <ul className="space-y-3">
              {result.data.items.map((shop) => (
                <li
                  key={shop.slug}
                  className="flex flex-wrap items-center gap-3 rounded-xl bg-white p-4"
                >
                  <ShopLogo shop={shop} className="size-12 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/boutique/${shop.slug}`}
                      className="block truncate font-bold hover:underline"
                    >
                      {shop.name}
                    </Link>
                    <p className="text-ink-500 truncate text-sm">
                      {shop.city}
                      {shop.neighborhood ? ` — ${shop.neighborhood}` : ""}
                    </p>
                  </div>
                  <FollowButton slug={shop.slug} shopName={shop.name} following />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
