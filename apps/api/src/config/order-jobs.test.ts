import { describe, expect, it } from "vitest";
import { orderJobsEveryMs } from "./order-jobs.js";

describe("Rythme des tâches liées aux commandes (S9-T05)", () => {
  it("chaque minute quand les ventes sont ouvertes, chaque heure en vitrine", () => {
    expect(orderJobsEveryMs({ SALES_OPEN: true })).toBe(60_000);
    expect(orderJobsEveryMs({ SALES_OPEN: false })).toBe(3_600_000);
  });
});
