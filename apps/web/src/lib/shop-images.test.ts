import { describe, expect, it } from "vitest";
import { parseShopImage, shopImageSrc } from "./shop-images";

const V = "0123456789abcdef";

describe("adresse des images de boutique (S9-T12)", () => {
  it("aller et retour", () => {
    const [, , , slug, file] = shopImageSrc("m-shop", "logo", V).split("/");
    expect(parseShopImage(slug!, file!)).toEqual({ slug: "m-shop", kind: "logo" });
  });
  it("refuse toute autre forme : rien d'inventé ne part vers l'API", () => {
    for (const [slug, file] of [
      ["../admin", `logo-${V}.webp`],
      ["m-shop", "logo.webp"],
      ["m-shop", `banniere-${V}.webp`],
      ["m-shop", `cover-${V}.svg`],
      ["M SHOP", `cover-${V}.webp`],
    ] as const)
      expect(parseShopImage(slug, file)).toBeNull();
  });
});
