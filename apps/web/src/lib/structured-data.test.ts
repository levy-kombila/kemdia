import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INFO_PAGES, infoDescription, type InfoSlug } from "./site";
import { jsonForScript, siteJsonLd } from "./structured-data";

describe("Ce que Google lit (S9-T16)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("nom du site, adresse et logo", () => {
    vi.stubEnv("SITE_URL", "https://www.kemdia.com");
    expect(siteJsonLd()["@graph"]).toMatchObject([
      { "@type": "WebSite", name: "Kemdia", url: "https://www.kemdia.com/" },
      { "@type": "Organization", logo: "https://www.kemdia.com/images/logo-kemdia.png" },
    ]);
    expect(readFileSync("public/images/logo-kemdia.png").subarray(1, 4).toString()).toBe("PNG");
  });

  it("jamais de balise fermée dans le script", () => {
    expect(jsonForScript({ a: "</script>" })).not.toContain("<");
  });

  it("favicon.ico : trois tailles, dont 48 px (minimum demandé par Google)", () => {
    const icon = readFileSync("src/app/favicon.ico");
    expect([icon[6], icon[22], icon[38]]).toEqual([16, 32, 48]);
  });

  it("une description différente par page d'information", () => {
    const slugs = Object.keys(INFO_PAGES) as InfoSlug[];
    expect(new Set(slugs.map(infoDescription)).size).toBe(slugs.length);
  });

  it("ventes fermées : ni livraison ni paiement annoncés", () => {
    vi.stubEnv("SALES_OPEN", "false");
    expect(infoDescription("livraison")).toContain("seront publiées");
    expect(infoDescription("paiement")).toContain("seront publiés");
    vi.stubEnv("SALES_OPEN", "true");
    expect(infoDescription("paiement")).toContain("Mobile Money");
  });
});
