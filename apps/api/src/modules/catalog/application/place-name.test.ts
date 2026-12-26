import { CITIES } from "@kemdia/contracts/delivery";
import { describe, expect, it } from "vitest";
import { parsePlaceName } from "./catalog.service.js";

describe("quartier dans l'adresse de l'annuaire (S9-T21)", () => {
  it("chaque quartier du contrat est accepté, sinon le tri « mon quartier » l'ignorerait", () => {
    const names = CITIES.flatMap((city) => [...city.neighborhoods]);
    expect(names.filter((name) => parsePlaceName(name) !== name)).toEqual([]);
  });

  it("ancien tiret cadratin (lien déjà partagé) : ramené au tiret simple (S9-T24)", () => {
    expect(parsePlaceName("Owendo \u2014 Port")).toBe("Owendo - Port");
  });

  it("autre chose qu'un nom de lieu : ignoré", () => {
    for (const value of [undefined, 4, "", "x", "<b>Glass</b>", "a;b", "é".repeat(81)]) {
      expect(parsePlaceName(value)).toBeUndefined();
    }
  });
});
