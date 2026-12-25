import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Les bloqueurs de publicité refusent certaines adresses (règle « /publicites/* » de Liste FR, panne du 2026-12-25,
 * ADR-0072). Par prudence, aucun dossier de page ne porte un mot de ce genre.
 */
describe("adresses des pages", () => {
  it("aucune ne ressemble à une adresse de publicité", () => {
    const folders = readdirSync(__dirname, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      // « [bannerId] » : un paramètre, remplacé par sa valeur dans l'adresse
      .filter((name) => !name.startsWith("["));
    expect(folders).toContain("a-la-une");
    expect(
      folders.filter((name) => /publici|^pubs?$|^ads?$|banni|banner|sponsor|advert/i.test(name)),
    ).toEqual([]);
  });
});
