"use client";

import { useEffect } from "react";
import { LocationModal } from "@/components/location/LocationModal";
import { markFirstHydrationDone } from "@/lib/hydration";
// Écoute la proposition d'installation dès l'ouverture, bien avant l'arrivée au pied de page (S9-T18)
import "@/lib/install-prompt";
import { ZONES, type DeliveryTariffTable } from "@/lib/delivery";
import { CartProvider } from "./CartProvider";
import { DeliveryTariffsProvider } from "./DeliveryTariffsProvider";
import { FavoritesProvider } from "./FavoritesProvider";
import { LocationProvider } from "./LocationProvider";
import { SalesProvider } from "./SalesProvider";
import { ToastProvider } from "./ToastProvider";

/** `signedIn` : un cookie de session existe (lu par le layout, sans appel à l'API) — panier du compte ou du navigateur. */
export function Providers({
  children,
  signedIn = false,
  tariffs,
  salesOpen = true,
}: {
  children: React.ReactNode;
  signedIn?: boolean;
  /** Barème de livraison lu par le serveur (S7-T02) ; absent : barème du contrat */
  tariffs?: DeliveryTariffTable;
  /** Ventes ouvertes (S9-T05) : sinon, commande et livraison grisées */
  salesOpen?: boolean;
}) {
  useEffect(markFirstHydrationDone, []);
  return (
    <SalesProvider open={salesOpen}>
      <ToastProvider>
        <DeliveryTariffsProvider tariffs={tariffs ?? ZONES}>
          <CartProvider signedIn={signedIn}>
            <FavoritesProvider>
              <LocationProvider>
                {children}
                <LocationModal />
              </LocationProvider>
            </FavoritesProvider>
          </CartProvider>
        </DeliveryTariffsProvider>
      </ToastProvider>
    </SalesProvider>
  );
}
