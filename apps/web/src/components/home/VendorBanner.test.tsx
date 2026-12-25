import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { VendorBanner } from "./VendorBanner";

describe("<VendorBanner /> (S9-T06 : devenir vendeur sur petit écran)", () => {
  it("visiteur ou client : vers la page des vendeurs, caché seulement là où l'encart vert existe", () => {
    render(<VendorBanner vendor={false} />);
    const link = screen.getByRole("link", { name: /Devenir vendeur/ });
    expect(link).toHaveAttribute("href", "/vendre");
    expect(link).toHaveClass("xl:hidden");
  });

  it("vendeur : vers sa boutique", () => {
    render(<VendorBanner vendor />);
    expect(screen.getByRole("link", { name: /Votre boutique/ })).toHaveAttribute(
      "href",
      "/vendeur",
    );
  });
});
