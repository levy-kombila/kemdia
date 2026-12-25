import { describe, expect, it } from "vitest";
import {
  BANNER_RULES,
  checkContent,
  checkDimensions,
  checkUpload,
  stateOf,
  visibleBanners,
  type Banner,
  type BannerContent,
} from "./banner.js";

const content: BannerContent = {
  title: "Joyeux Noël",
  subtitle: null,
  buttonLabel: null,
  link: null,
  theme: "christmas",
  startsOn: "2026-12-01",
  endsOn: "2026-12-26",
  published: true,
};
const codeOf = (change: Partial<BannerContent>) => {
  try {
    checkContent({ ...content, ...change });
    return "ok";
  } catch (error) {
    return (error as { code: string }).code;
  }
};

describe("Publicités de l'accueil (S9-T07)", () => {
  it("nettoie les textes ; vide devient absent", () => {
    expect(
      checkContent({
        ...content,
        title: "  Noël  ",
        subtitle: " ",
        link: " /promotions?tri=prix ",
      }),
    ).toMatchObject({ title: "Noël", subtitle: null, link: "/promotions?tri=prix" });
  });

  it("refuse un lien vers un autre site, un bouton sans lien, des dates fausses ou inversées", () => {
    for (const link of [
      "https://pirate.example",
      "//pirate.example",
      "/\\pirate.example",
      "javascript:alert(1)",
      "/a b",
      "/.//pirate.example",
      "/..//pirate.example",
      "/%2e//pirate.example",
      "/a//b",
    ])
      expect(codeOf({ link }), link).toBe("PUBLICITE_INVALIDE");
    expect(codeOf({ buttonLabel: "Voir" })).toBe("PUBLICITE_INVALIDE");
    expect(codeOf({ buttonLabel: "Voir", link: "/promotions" })).toBe("ok");
    for (const link of ["/", "/produit/robe-wax?variante=A-1", "/infos/livraison#zones"])
      expect(codeOf({ link }), link).toBe("ok");
    expect(codeOf({ startsOn: "0000-01-01" })).toBe("PUBLICITE_INVALIDE");
    expect(codeOf({ startsOn: "2026-02-31" })).toBe("PUBLICITE_INVALIDE");
    expect(codeOf({ endsOn: "2026-11-30" })).toBe("PUBLICITE_INVALIDE");
    expect(codeOf({ title: "ab" })).toBe("PUBLICITE_INVALIDE");
    expect(codeOf({ title: "a".repeat(61) })).toBe("PUBLICITE_INVALIDE");
    expect(codeOf({ subtitle: "texte \u202e inversé" })).toBe("PUBLICITE_INVALIDE");
  });

  it("dates comprises, à l'heure de Libreville", () => {
    const at = (iso: string) => stateOf(content, new Date(iso));
    expect(at("2026-11-30T22:59:59Z")).toBe("scheduled");
    expect(at("2026-11-30T23:00:00Z")).toBe("live"); // 1er décembre, minuit à Libreville
    expect(at("2026-12-26T22:59:59Z")).toBe("live");
    expect(at("2026-12-26T23:00:00Z")).toBe("ended");
    expect(stateOf({ ...content, published: false }, new Date("2026-12-10"))).toBe("draft");
  });

  it("montre celles du moment, les plus récentes d'abord, 5 au plus", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const banner = (i: number, change: Partial<Banner> = {}): Banner => ({
      ...content,
      id: String(i),
      imageVersion: null,
      createdAt: new Date(now.getTime() + i),
      updatedAt: now,
      ...change,
    });
    const all = [0, 1, 2, 3, 4, 5, 6].map((i) => banner(i));
    all.push(banner(9, { published: false }));
    expect(visibleBanners(all, now).map((b) => b.id)).toEqual(["6", "5", "4", "3", "2"]);
  });

  it("image : format lu dans les octets, dimensions minimales", () => {
    expect(() => checkUpload(new TextEncoder().encode("<svg onload=alert(1)>"))).toThrow(/JPEG/);
    expect(() => checkUpload(new Uint8Array(BANNER_RULES.maxUploadBytes + 1))).toThrow(/5 Mo/);
    expect(checkUpload(new Uint8Array([0xff, 0xd8, 0xff]))).toBe("jpeg");
    expect(() => checkDimensions(599, 400)).toThrow(/petite/);
    expect(() => checkDimensions(600, 300)).not.toThrow();
  });
});
