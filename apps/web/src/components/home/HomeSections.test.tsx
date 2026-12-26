import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { PublicShop } from "@kemdia/contracts";

const getShops = vi.hoisted(() => vi.fn());
vi.mock("@/lib/catalog", () => ({ getShops }));
const { ShopsSection } = await import("./HomeSections");

const shop = (slug: string, productCount: number): PublicShop => ({
  slug,
  name: slug,
  city: "Libreville",
  neighborhood: null,
  landmark: null,
  position: null,
  description: "",
  official: false,
  since: "2026-12-25T00:00:00.000Z",
  productCount,
  logoVersion: null,
  coverVersion: null,
});

it("accueil : seulement les boutiques qui ont un produit (S9-T11)", async () => {
  getShops.mockImplementationOnce(async () => ({ items: [shop("vide", 0), shop("m-shop", 1)] }));
  render(await ShopsSection());
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(screen.getByRole("link", { name: /m-shop/ })).toHaveAttribute("href", "/boutique/m-shop");
});

it("aucune boutique, ou panne : pas de section, l'accueil reste affiché", async () => {
  getShops.mockImplementationOnce(async () => ({ items: [] }));
  expect(await ShopsSection()).toBeNull();
  getShops.mockImplementationOnce(async () => {
    throw new Error("API injoignable");
  });
  expect(await ShopsSection()).toBeNull();
});
