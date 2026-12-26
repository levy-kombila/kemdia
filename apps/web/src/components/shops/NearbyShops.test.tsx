import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { PublicShop } from "@kemdia/contracts";
import { NearbyShops } from "./NearbyShops";

const shop = (name: string, position: PublicShop["position"]): PublicShop => ({
  slug: name,
  name,
  city: "Libreville",
  neighborhood: null,
  landmark: null,
  position,
  description: "",
  official: false,
  since: "2026-12-25T00:00:00.000Z",
  productCount: 1,
  logoVersion: null,
  coverVersion: null,
});
const SHOPS = [
  shop("sans-position", null),
  shop("loin", { lat: -0.72, lng: 8.78 }),
  shop("pres", { lat: 0.392, lng: 9.454 }),
];
const at = (accuracy: number) =>
  vi.stubGlobal("navigator", {
    ...navigator,
    geolocation: {
      getCurrentPosition: (done: (p: object) => void) =>
        done({ coords: { latitude: 0.39, longitude: 9.45, accuracy } }),
    },
  });
const order = () => screen.getAllByRole("link").map((a) => a.getAttribute("href"));
const START = ["/boutique/sans-position", "/boutique/loin", "/boutique/pres"];

afterEach(() => vi.unstubAllGlobals());

it("tri par distance : la plus proche d'abord, sans position à la fin ; rien n'est envoyé", async () => {
  const fetch = vi.fn();
  at(20);
  vi.stubGlobal("fetch", fetch);
  render(<NearbyShops shops={SHOPS} />);
  expect(order()).toEqual(START);
  fireEvent.click(screen.getByRole("button", { name: "Trier par distance" }));
  expect(await screen.findByText("à 500 m")).toBeInTheDocument();
  expect(order()).toEqual(["/boutique/pres", "/boutique/loin", "/boutique/sans-position"]);
  expect(screen.getByRole("status")).toHaveTextContent(/de cette page.*pas donné leur position/);
  expect(fetch).not.toHaveBeenCalled();
});

it("position trop imprécise : aucune distance fausse, l'ordre ne change pas", async () => {
  at(15_000);
  render(<NearbyShops shops={SHOPS} />);
  fireEvent.click(screen.getByRole("button", { name: "Trier par distance" }));
  expect(await screen.findByText(/trop imprécise/)).toBeInTheDocument();
  expect(order()).toEqual(START);
});

it("aucune boutique n'a de position : pas de bouton", () => {
  render(<NearbyShops shops={[SHOPS[0]!]} />);
  expect(screen.queryByRole("button")).toBeNull();
});
