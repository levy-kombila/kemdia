import { describe, expect, it } from "vitest";
import { changePercent, changeText, niceMax } from "./sales";

describe("chiffres du tableau de bord vendeur (S9-T03)", () => {
  it("évolution : arrondie ; rien à comparer sans vente avant", () => {
    expect(changePercent(125, 100)).toBe(25);
    expect(changePercent(0, 100)).toBe(-100);
    expect(changePercent(5, 0)).toBeNull();
    expect(changeText(125, 100, 30)).toBe("+25 % par rapport aux 30 jours d'avant");
    expect(changeText(50, 100, 30)).toBe("-50 % par rapport aux 30 jours d'avant");
    expect(changeText(100, 100, 30)).toBe("Comme les 30 jours d'avant");
    expect(changeText(5, 0, 30)).toBe("Aucune vente les 30 jours d'avant");
  });

  it("haut du graphique : rond, jamais sous la plus grande barre", () => {
    expect(niceMax(0)).toBe(1);
    expect(niceMax(14_500)).toBe(20_000);
    expect(niceMax(20_000)).toBe(20_000);
    expect(niceMax(61_000)).toBe(100_000);
  });
});
