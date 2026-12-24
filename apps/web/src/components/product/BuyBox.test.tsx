import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useCart } from "@/components/providers/CartProvider";
import { Providers } from "@/components/providers/Providers";
import { AddToCartButton } from "./AddToCartButton";
import { BuyBox } from "./BuyBox";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const line = {
  variantId: "2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f6a",
  productId: "0b9f1c7e-3f5a-4b8e-9c2d-1a2b3c4d5e6f",
  slug: "casque-test",
  title: "Casque",
  variantName: "",
  price: 80000,
  image: null,
  maxQuantity: 3,
};

function CartCount() {
  return <span data-testid="count">{useCart().count}</span>;
}

const show = (salesOpen: boolean) =>
  render(
    <Providers salesOpen={salesOpen}>
      <BuyBox line={line} />
      <AddToCartButton line={line} variant="icon" />
      <CartCount />
    </Providers>,
  );

describe("Encadré d'achat (S9-T05)", () => {
  it("vitrine : boutons grisés « Bientôt disponible », ni livraison ni paiement annoncés, panier inchangé", async () => {
    show(false);
    const button = screen.getByRole("button", { name: "Bientôt disponible" });
    expect(button).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Commande de « Casque » : bientôt disponible" }),
    ).toBeDisabled();
    await userEvent.click(button);
    expect(screen.getByTestId("count")).toHaveTextContent("0");
    expect(screen.getByText("En stock")).toBeInTheDocument();
    expect(screen.queryByText(/Airtel Money/)).toBeNull();
    expect(screen.queryByText(/Choisir ma ville/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Acheter maintenant" })).toBeNull();
  });

  it("ventes ouvertes : achat possible comme avant", async () => {
    show(true);
    await userEvent.click(screen.getByRole("button", { name: "Ajouter au panier" }));
    expect(screen.getByTestId("count")).toHaveTextContent("1");
    expect(screen.getByText(/Airtel Money/)).toBeInTheDocument();
  });
});
