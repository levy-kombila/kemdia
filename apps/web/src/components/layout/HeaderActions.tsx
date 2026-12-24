"use client";

import { Heart, MapPin } from "lucide-react";
import Link from "next/link";
import { useSalesOpen } from "@/components/providers/SalesProvider";
import { useDeliveryLocation } from "@/components/providers/LocationProvider";
import { MiniCart } from "@/components/cart/MiniCart";
import { useFavorites } from "@/components/providers/FavoritesProvider";
import { AccountMenu, type HeaderAccount } from "./AccountMenu";

export function LocationButton() {
  const { city, location, openModal } = useDeliveryLocation();
  const salesOpen = useSalesOpen();
  return (
    <button
      type="button"
      onClick={openModal}
      className="hover:bg-ink-50 flex items-center gap-2 rounded-lg px-2 py-1 text-left"
      aria-haspopup="dialog"
    >
      <MapPin className="text-brand-600 size-5 shrink-0" aria-hidden />
      <span className="hidden leading-tight xl:block">
        <span className="text-ink-500 block text-[0.7rem]">
          {salesOpen ? "Livrer à" : "Ma ville"}
        </span>
        <span className="block max-w-36 truncate text-sm font-semibold">
          {city
            ? `${city.name}${location?.neighborhood ? `, ${location.neighborhood}` : ""}`
            : "Choisir ma ville"}
        </span>
      </span>
      <span className="sr-only xl:hidden">
        {salesOpen ? "Choisir ma ville de livraison" : "Choisir ma ville"}
      </span>
    </button>
  );
}

export function FavoritesLink() {
  const { items, hydrated } = useFavorites();
  const count = hydrated ? items.length : 0;
  return (
    <Link
      href="/favoris"
      className="hover:bg-ink-50 relative flex items-center gap-2 rounded-lg px-2 py-1"
    >
      <Heart className="text-ink-700 size-6" aria-hidden />
      <span className="hidden text-sm font-semibold xl:block">Favoris</span>
      <span className="sr-only xl:hidden">Favoris</span>
      {count > 0 && (
        <span className="bg-brand-600 absolute left-6 top-0 grid min-w-4 place-items-center rounded-full px-1 text-[0.6rem] font-bold text-white">
          {count}
          <span className="sr-only"> produit(s)</span>
        </span>
      )}
    </Link>
  );
}

export function HeaderActions({ account }: { account: HeaderAccount }) {
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      <LocationButton />
      <AccountMenu account={account} />
      <FavoritesLink />
      <MiniCart />
    </div>
  );
}
