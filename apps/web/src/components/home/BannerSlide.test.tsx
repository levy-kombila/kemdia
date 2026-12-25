import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BannerSlide, type BannerView } from "./BannerSlide";
import { Hero } from "./Hero";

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

describe("<Hero /> avec des publicités", () => {
  const count = (n: number) => {
    const { unmount } = render(
      <Hero
        categories={[]}
        techDeals={[]}
        cheapestTech={0}
        fashion={[]}
        banners={Array.from({ length: n }, (_, i) => ({ ...banner, id: String(i) }))}
      />,
    );
    const labels = screen
      .getAllByRole("button", { name: /^Afficher la bannière/ })
      .map((b) => b.getAttribute("aria-label"));
    unmount();
    return labels;
  };
  it("publicités d'abord, complétées jusqu'à 4 par les bannières habituelles", () => {
    expect(count(0)).toHaveLength(3);
    expect(count(1)).toHaveLength(4);
    expect(count(1)[0]).toContain("Joyeux Noël");
    expect(count(3)).toHaveLength(4);
    expect(count(5)).toHaveLength(5);
  });
});
