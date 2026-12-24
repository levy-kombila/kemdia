import { afterEach, describe, expect, it, vi } from "vitest";
import { salesOpen } from "./sales";
import { SITE, siteDescription, siteTagline } from "./site";

describe("Ventes ouvertes ou vitrine (S9-T05)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("fermées en production sauf « true » explicite, ouvertes ailleurs", () => {
    expect(salesOpen({ APP_ENV: "production" })).toBe(false);
    expect(salesOpen({ APP_ENV: "production", SALES_OPEN: "" })).toBe(false);
    expect(salesOpen({ APP_ENV: "production", SALES_OPEN: "oui" })).toBe(false);
    expect(salesOpen({ APP_ENV: "production", SALES_OPEN: "true" })).toBe(true);
    expect(salesOpen({ APP_ENV: "demo" })).toBe(true);
    expect(salesOpen({ APP_ENV: "demo", SALES_OPEN: "false" })).toBe(false);
    expect(salesOpen({})).toBe(true);
  });

  it("en vitrine, l'accroche et la description ne promettent ni paiement ni livraison", () => {
    vi.stubEnv("SALES_OPEN", "false");
    expect(`${siteTagline()} ${siteDescription()}`).not.toMatch(/livr|Mobile Money/i);
    vi.stubEnv("SALES_OPEN", "true");
    expect(siteDescription()).toBe(SITE.description);
  });
});
