import type { MetadataRoute } from "next";
import { SITE, THEME_COLOR, siteDescription, siteTagline } from "@/lib/site";

// Textes selon l'état des ventes (SALES_OPEN), lu au démarrage du serveur : rendu à la demande
export const dynamic = "force-dynamic";

/** Fiche de l'application (S9-T18, ADR-0081) : le téléphone la lit pour installer Kemdia sur l'écran d'accueil. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    // Identité fixe : la changer ferait installer une deuxième application à côté de la première
    id: "/",
    name: `${SITE.name} — ${siteTagline()}`,
    short_name: SITE.name,
    description: siteDescription(),
    lang: "fr-GA",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: THEME_COLOR,
    categories: ["shopping"],
    icons: [
      { src: "/images/application-192.png", sizes: "192x192", type: "image/png" },
      { src: "/images/application-512.png", sizes: "512x512", type: "image/png" },
      // Android découpe l'icône en rond ou en carré arrondi : fond plein, « K » dans la zone toujours visible
      {
        src: "/images/application-masque-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "Boutiques", url: "/boutiques" },
      { name: "Promotions", url: "/promotions" },
      { name: "Mes favoris", url: "/favoris" },
    ],
  };
}
