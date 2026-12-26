import { SITE, siteTagline } from "@/lib/site";
import { jsonForScript, siteJsonLd } from "@/lib/structured-data";
import type { Metadata } from "next";
import { CategoryBubbles } from "@/components/home/CategoryBubbles";
import { FlashSales } from "@/components/home/FlashSales";
import { Hero } from "@/components/home/Hero";
import { HomeBelowFold } from "@/components/home/HomeSections";
import { Newsletter } from "@/components/home/Newsletter";
import { TopBanners } from "@/components/home/TopBanners";
import { VendorBanner } from "@/components/home/VendorBanner";
import { currentBanners } from "@/lib/banners";
import { getCurrentAccount } from "@/lib/auth/session";
import { getCategoryHighlights, getDeals, getRootCategories, listProducts } from "@/lib/catalog";

// Rendu à la demande : les liens absolus (aperçus WhatsApp) utilisent l'adresse du serveur (SITE_URL)
export const dynamic = "force-dynamic";

// Une seule adresse pour l'accueil dans Google, même ouvert depuis l'adresse de l'hébergeur (S9-T05)
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  // Haut de la page seulement (visible à l'ouverture) : le reste arrive zone par zone (HomeSections, S3-T08)
  const [roots, cheapestTech, fashion, techShowcase, highlights, deals, current, banners] =
    await Promise.all([
      getRootCategories(),
      listProducts({ category: "high-tech", sort: "prix-asc", pageSize: 1 }),
      listProducts({ category: "mode", pageSize: 1 }),
      listProducts({ category: "high-tech", pageSize: 2 }),
      getCategoryHighlights(12),
      getDeals(10),
      // Encart du compte (S8-T08) : même lecture que l'en-tête (une seule fois par requête, sans API sans cookie)
      getCurrentAccount(),
      // Publicités de l'équipe (S9-T07) : ne bloquent jamais la page
      currentBanners(),
    ]);
  const account =
    current.status === "signed-in"
      ? {
          firstName: current.account.firstName,
          vendor: current.account.roles.includes("vendor"),
        }
      : null;

  return (
    <div className="container-page space-y-3 py-3 sm:space-y-4 lg:py-4">
      <script
        type="application/ld+json"
        // Nom et logo du site pour Google (S9-T16) : textes fixes du site, « < » échappé
        // nosemgrep: typescript.react.security.audit.react-dangerouslysetinnerhtml.react-dangerouslysetinnerhtml
        dangerouslySetInnerHTML={{ __html: jsonForScript(siteJsonLd()) }}
      />
      <h1 className="sr-only">
        {SITE.name} — {siteTagline()}
      </h1>
      <TopBanners banners={banners} />
      <Hero
        categories={roots}
        techDeals={techShowcase.items}
        cheapestTech={cheapestTech.items[0]?.price ?? 0}
        fashion={fashion.items}
        account={account}
        preload={!banners[0]?.imageVersion}
        autoplay={banners.length === 0}
      />
      <VendorBanner vendor={account?.vendor ?? false} />
      <CategoryBubbles items={highlights} />
      <FlashSales deals={deals} />
      <HomeBelowFold />

      <Newsletter />
    </div>
  );
}
