"use client";

import type { PublicShop } from "@kemdia/contracts";
import { LocateFixed } from "lucide-react";
import { useState } from "react";
import {
  distanceKm,
  distanceLabel,
  locate,
  LOCATE_MESSAGE,
  MAX_ERROR_M,
  type Position,
} from "@/lib/geo";
import { ShopCard } from "./ShopCard";

/**
 * Boutiques de la page, de la plus proche à la plus lointaine quand le client donne sa position (S9-T21, ADR-0084).
 * Demandée au clic seulement ; gardée dans la page, jamais envoyée ni enregistrée. Une boutique sans position reste
 * après les autres, dans l'ordre du serveur.
 */
export function NearbyShops({ shops }: { shops: PublicShop[] }) {
  const [from, setFrom] = useState<Position | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const located = shops.filter((s) => s.position).length;

  const sort = async () => {
    setBusy(true);
    setMessage("");
    const found = await locate(MAX_ERROR_M.shop);
    setBusy(false);
    if (!found.ok) return setMessage(LOCATE_MESSAGE[found.reason]);
    setFrom(found.position);
    setMessage(
      `Boutiques de cette page, de la plus proche à la plus lointaine (à vol d'oiseau)${
        located < shops.length ? " ; à la fin, celles qui n'ont pas donné leur position." : "."
      }`,
    );
  };

  const items = shops.map((shop) => ({
    shop,
    km: from && shop.position ? distanceKm(from, shop.position) : null,
  }));
  if (from) items.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity) || 0);

  return (
    <div className="space-y-3">
      {located > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="button"
            onClick={sort}
            disabled={busy}
            className="border-ink-200 hover:bg-ink-50 inline-flex items-center gap-2 rounded-full border bg-white px-4 py-2 text-sm font-semibold disabled:opacity-60"
          >
            <LocateFixed className="size-4" aria-hidden />
            {busy ? "Recherche…" : "Trier par distance"}
          </button>
          <p role="status" className="text-ink-700 text-sm">
            {message || "Votre position reste sur votre appareil."}
          </p>
        </div>
      )}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ shop, km }) => (
          <li key={shop.slug}>
            <ShopCard shop={shop} distance={km === null ? undefined : distanceLabel(km)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
