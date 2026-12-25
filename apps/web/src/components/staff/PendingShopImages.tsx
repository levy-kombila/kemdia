import type { PendingShopImageList } from "@kemdia/contracts";
import { SHOP_LIMITS } from "@kemdia/contracts/constants";
import Link from "next/link";
import { decideShopImageAction } from "@/lib/staff/actions";

const LABEL = { logo: "Logo", cover: "Photo de couverture" } as const;

/** Logos et couvertures à examiner (S9-T12, ADR-0075), en tête de la page « Boutiques ». Rien à examiner : rien. */
export function PendingShopImages({ items }: PendingShopImageList) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="images-boutiques" className="space-y-3">
      <h2 id="images-boutiques" className="text-lg font-extrabold">
        Logos et photos à examiner ({items.length})
      </h2>
      <p className="text-ink-600 text-sm">
        Refusez une marque que la boutique n&apos;a pas le droit d&apos;utiliser, un numéro de
        téléphone, une image choquante ou illisible.
      </p>
      <ul className="grid gap-3 xl:grid-cols-2">
        {items.map(({ shopId, shopName, kind, version }) => (
          <li key={`${shopId}-${kind}`} className="space-y-3 rounded-xl bg-white p-4">
            <p className="font-bold">
              <Link href={`/equipe/boutiques/${shopId}`} className="underline">
                {shopName}
              </Link>{" "}
              — {LABEL[kind]}
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/equipe/boutiques/${shopId}/image/${kind}?v=${version}`}
              alt={`${LABEL[kind]}, proposition de ${shopName}`}
              className={`border-ink-100 border ${kind === "logo" ? "size-40 rounded-2xl" : "aspect-[4/1] w-full rounded-xl object-cover"}`}
            />
            <div className="flex flex-wrap items-start gap-2">
              <form action={decideShopImageAction}>
                <Hidden shopId={shopId} kind={kind} version={version} decision="approve" />
                <button
                  type="submit"
                  className="bg-forest-600 hover:bg-forest-700 rounded-full px-5 py-2 text-sm font-semibold text-white"
                >
                  Valider
                  <span className="sr-only">
                    {" "}
                    : {LABEL[kind]}, {shopName}
                  </span>
                </button>
              </form>
              <details className="min-w-0 flex-1">
                <summary className="border-ink-300 hover:bg-ink-50 w-fit cursor-pointer rounded-full border px-5 py-2 text-sm font-semibold">
                  Refuser
                  <span className="sr-only">
                    {" "}
                    : {LABEL[kind]}, {shopName}
                  </span>
                </summary>
                <form action={decideShopImageAction} className="mt-3 space-y-2">
                  <Hidden shopId={shopId} kind={kind} version={version} decision="reject" />
                  <label className="block text-sm font-semibold">
                    Motif, montré au vendeur
                    <textarea
                      name="reason"
                      required
                      minLength={SHOP_LIMITS.reasonMin}
                      maxLength={SHOP_LIMITS.reasonMax}
                      rows={2}
                      className="border-ink-300 mt-1 block w-full rounded-lg border p-2 font-normal"
                    />
                  </label>
                  <button
                    type="submit"
                    className="bg-brand-600 hover:bg-brand-700 rounded-full px-5 py-2 text-sm font-semibold text-white"
                  >
                    Refuser cette image
                  </button>
                </form>
              </details>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Hidden(values: { shopId: string; kind: string; version: string; decision: string }) {
  return Object.entries(values).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ));
}
