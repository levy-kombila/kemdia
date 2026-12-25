import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BannerSlide, WIDE_SLIDE, type BannerView } from "./BannerSlide";
import { TopBanners } from "./TopBanners";

const banner: BannerView = {
  id: "3f1c0c58-8f0e-4a55-9d2b-0d5a3f5b7c11",
  title: "Joyeux Noël",
  subtitle: "Des idées cadeaux",
  buttonLabel: "Voir",
  link: "/categories",
  theme: "christmas",
  imageVersion: null,
};

describe("<BannerSlide />", () => {
  it("sans image : titre, texte et bouton", () => {
    render(<BannerSlide banner={banner} className="" />);
    expect(screen.getByRole("heading", { name: "Joyeux Noël" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Voir" })).toHaveAttribute("href", "/categories");
  });

  it("avec image : toute l'image est le lien, lue avec le titre", () => {
    render(<BannerSlide banner={{ ...banner, imageVersion: "0123456789abcdef" }} className="" />);
    expect(screen.getByRole("link", { name: "Joyeux Noël" })).toHaveAttribute(
      "href",
      "/categories",
    );
    expect(screen.getByRole("img", { name: "Joyeux Noël" })).toHaveAttribute(
      "src",
      `/images/b/${banner.id}-0123456789abcdef.webp`,
    );
  });
});

describe("<TopBanners /> (S9-T10)", () => {
  it("même format que les images (1600 × 500) sur tous les écrans (S9-T14)", () => {
    expect(WIDE_SLIDE).toContain("aspect-[16/5]");
    expect(WIDE_SLIDE).not.toMatch(/(sm|md|lg|xl):aspect|min-h-/);
  });
  it("aucune publicité : rien, l'accueil garde ses bannières habituelles", () => {
    const { container } = render(<TopBanners banners={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
  it("les publicités seules, dans leur propre carrousel", () => {
    render(<TopBanners banners={[banner, { ...banner, id: "2", title: "Soldes" }]} />);
    expect(screen.getByRole("region", { name: "À la une" })).toBeVisible();
    expect(screen.getAllByRole("button", { name: /^Afficher la bannière/ })).toHaveLength(2);
  });
});
