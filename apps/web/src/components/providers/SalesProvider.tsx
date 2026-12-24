"use client";

import { createContext, useContext } from "react";

/** Ventes ouvertes (S9-T05) ; sans fournisseur (tests), ouvertes. */
const SalesContext = createContext(true);

/** Réglage lu par le serveur (`salesOpen()`), transmis aux composants du navigateur. */
export function SalesProvider({ open, children }: { open: boolean; children: React.ReactNode }) {
  return <SalesContext.Provider value={open}>{children}</SalesContext.Provider>;
}

export function useSalesOpen(): boolean {
  return useContext(SalesContext);
}
