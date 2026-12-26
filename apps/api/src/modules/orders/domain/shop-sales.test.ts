import { describe, expect, it } from "vitest";
import { dayStart, shopSales } from "./shop-sales.js";

describe("ventes d'une boutique par jour (S9-T03)", () => {
  // 23 h 30 UTC le 26 : déjà le 27 à Libreville
  const now = new Date("2026-12-26T23:30:00.000Z");

  it("jour de Libreville : minuit à 23 h UTC la veille", () => {
    expect(dayStart(now, 0).toISOString()).toBe("2026-12-26T23:00:00.000Z");
    expect(dayStart(new Date("2026-12-26T22:59:59.000Z"), 0).toISOString()).toBe(
      "2026-12-25T23:00:00.000Z",
    );
  });

  it("un élément par jour, zéros compris ; période d'avant à part ; plus ancien ignoré", () => {
    const sales = shopSales(
      [
        { date: "2026-12-27", orders: 2, amount: 30_000 },
        { date: "2026-12-25", orders: 1, amount: 5_000 },
        { date: "2026-12-24", orders: 4, amount: 9_000 },
        { date: "2026-12-21", orders: 9, amount: 99_000 },
      ],
      now,
      3,
    );
    expect(sales.days).toEqual([
      { date: "2026-12-25", orders: 1, amount: 5_000 },
      { date: "2026-12-26", orders: 0, amount: 0 },
      { date: "2026-12-27", orders: 2, amount: 30_000 },
    ]);
    expect(sales.current).toEqual({ orders: 3, amount: 35_000 });
    expect(sales.previous).toEqual({ orders: 4, amount: 9_000 });
  });
});
