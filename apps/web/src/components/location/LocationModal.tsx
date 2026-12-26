"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useDeliveryLocation } from "@/components/providers/LocationProvider";

/** Téléchargée seulement à la première ouverture (S9-T21) : aucune page ne paie son poids. */
const LocationDialog = dynamic(() => import("./LocationDialog").then((m) => m.LocationDialog), {
  ssr: false,
});

/**
 * Fenêtre montée seulement à la première ouverture (S7-T03) : fermée, elle n'est ni rendue par le serveur ni hydratée
 * au chargement de chaque page (liste des villes et quartiers). Une fois ouverte, elle reste montée.
 */
export function LocationModal() {
  const { isModalOpen } = useDeliveryLocation();
  const [opened, setOpened] = useState(false);
  if (isModalOpen && !opened) setOpened(true);
  return opened ? <LocationDialog /> : null;
}
