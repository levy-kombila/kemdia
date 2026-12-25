import "server-only";
import type { Banner } from "@kemdia/contracts";
import { connection } from "next/server";
import { catalogSource } from "@/lib/config/server-config";
import { createBannerSource } from "./api-banners";

/**
 * Mémoire commune à tout le serveur du site : Next.js charge ce fichier séparément pour les pages et pour les routes
 * (`route.ts`). Avec une simple variable, l'envoi d'une image ne viderait pas la mémoire lue par l'accueil.
 */
const shared = globalThis as { kemdiaBanners?: ReturnType<typeof createBannerSource> };
const source = () => (shared.kemdiaBanners ??= createBannerSource(catalogSource()));

/** Publicités à montrer sur l'accueil (jamais lues pendant `next build`). */
export async function currentBanners(): Promise<Banner[]> {
  await connection();
  return source().current();
}

export const forgetBanners = (): void => source().forget();
