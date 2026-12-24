import { describe, expect, it, vi } from "vitest";
import { prepareProduction } from "./prepare-production.js";

const steps = (migrate = 0, importCategories = () => Promise.resolve(112), demo = false) => ({
  hasDemoData: vi.fn(() => Promise.resolve(demo)),
  migrate: vi.fn(() => Promise.resolve(migrate)),
  importCategories: vi.fn(importCategories),
});

describe("prepareProduction (node dist/database/prepare-production.js, S9-T05)", () => {
  it("migrations puis catégories, en préproduction et en production", async () => {
    for (const APP_ENV of ["staging", "production"]) {
      const run = steps();
      const log = vi.fn();
      await expect(prepareProduction({ APP_ENV }, run, log, vi.fn())).resolves.toBe(0);
      expect(run.migrate).toHaveBeenCalledBefore(run.importCategories);
      expect(log).toHaveBeenCalledWith(expect.stringContaining("112 catégories, aucun produit"));
    }
  });

  it("refusée ailleurs : rien n'est lancé", async () => {
    for (const APP_ENV of [undefined, "local", "demo"]) {
      const run = steps();
      await expect(prepareProduction({ APP_ENV }, run, vi.fn(), vi.fn())).resolves.toBe(1);
      expect(run.migrate).not.toHaveBeenCalled();
      expect(run.importCategories).not.toHaveBeenCalled();
    }
  });

  it("base de la démo branchée par erreur : refusée en production, permise en préproduction", async () => {
    const production = steps(0, undefined, true);
    const error = vi.fn();
    await expect(
      prepareProduction({ APP_ENV: "production" }, production, vi.fn(), error),
    ).resolves.toBe(1);
    expect(production.importCategories).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(expect.stringMatching(/DÉMONSTRATION/));
    const staging = steps(0, undefined, true);
    await expect(
      prepareProduction({ APP_ENV: "staging" }, staging, vi.fn(), vi.fn()),
    ).resolves.toBe(0);
  });

  it("migrations en échec : pas de catégories", async () => {
    const run = steps(1);
    await expect(prepareProduction({ APP_ENV: "production" }, run, vi.fn(), vi.fn())).resolves.toBe(
      1,
    );
    expect(run.importCategories).not.toHaveBeenCalled();
  });

  it("catégories en échec : code 1, sans l'adresse de la base dans le message", async () => {
    const error = vi.fn();
    const run = steps(0, () => Promise.reject(new Error("postgresql://u:secret@base")));
    await expect(prepareProduction({ APP_ENV: "production" }, run, vi.fn(), error)).resolves.toBe(
      1,
    );
    expect(JSON.stringify(error.mock.calls)).not.toContain("secret");
  });
});
