import { readFileSync } from "node:fs";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import manifest from "./manifest";

describe("fiche de l'application (S9-T18)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("contient ce qu'un téléphone exige pour installer le site", () => {
    const fiche = manifest();
    expect(fiche).toMatchObject({
      id: "/",
      short_name: "Kemdia",
      start_url: "/",
      display: "standalone",
    });
    const any = fiche.icons!.filter((i) => !i.purpose).map((i) => i.sizes);
    expect(any).toEqual(["192x192", "512x512"]);
    expect(fiche.icons!.some((i) => i.purpose === "maskable")).toBe(true);
  });

  it("chaque icône existe, à la taille annoncée", async () => {
    for (const { src, sizes } of manifest().icons!) {
      const { width, height, format } = await sharp(readFileSync(`public${src}`)).metadata();
      expect(`${width}x${height}`, src).toBe(sizes);
      expect(format).toBe("png");
    }
  });

  it("ventes fermées : ni paiement ni livraison promis", () => {
    vi.stubEnv("SALES_OPEN", "false");
    const { name, description } = manifest();
    expect(`${name} ${description}`).not.toMatch(/livr|paiement|mobile money/i);
  });
});
