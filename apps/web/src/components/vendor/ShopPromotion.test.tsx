import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ShopPromotion } from "./ShopPromotion";

vi.mock("@/components/providers/ToastProvider", () => ({ useToast: () => ({ notify: vi.fn() }) }));

it("boutique du vendeur : adresse, WhatsApp et QR code (S9-T11)", () => {
  vi.stubEnv("SITE_URL", "https://kemdia.com");
  render(<ShopPromotion name="M-shop" slug="m-shop" />);
  expect(screen.getByText("https://kemdia.com/boutique/m-shop")).toBeVisible();
  const href = screen.getByRole("link", { name: "Partager sur WhatsApp" }).getAttribute("href")!;
  expect(decodeURIComponent(href)).toContain("Boutique M-shop sur Kemdia");
  expect(screen.getByRole("img", { name: "QR code de la boutique M-shop" })).toBeInTheDocument();
  vi.unstubAllEnvs();
});
