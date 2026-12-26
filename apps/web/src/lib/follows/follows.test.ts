import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { followMessage, isShopSlug } = await import("./messages");
const { stopFollowEmails } = await import("./unsubscribe");
const TOKEN = randomUUID();

describe("Boutiques suivies (S9-T17)", () => {
  it("adresse de boutique : jamais un chemin fabriqué", () => {
    expect(isShopSlug("shop-coco")).toBe(true);
    for (const bad of ["../admin", "a/b", "A", "", "unsubscribe?x=1", null, "a".repeat(81)])
      expect(isShopSlug(bad)).toBe(false);
  });

  it("code inconnu : message général", () => {
    expect(followMessage("BOUTIQUE_INTROUVABLE")).toContain("n'est plus ouverte");
    expect(followMessage("toString")).toContain("indisponible");
  });

  it("lien d'arrêt : jeton vérifié avant l'appel ; chaque réponse a son résultat", async () => {
    const status = vi.fn<() => number>();
    const fetch = vi.fn(async () => new Response(null, { status: status() }));
    const options = { url: "http://api", key: "k", timeoutMs: 1000, ip: null, fetch };
    expect(await stopFollowEmails("x", options)).toBe("lien-invalide");
    expect(fetch).not.toHaveBeenCalled();
    status.mockReturnValueOnce(204).mockReturnValueOnce(404).mockReturnValueOnce(503);
    expect(await stopFollowEmails(TOKEN, options)).toBe("arrete");
    expect(await stopFollowEmails(TOKEN, options)).toBe("lien-invalide");
    expect(await stopFollowEmails(TOKEN, options)).toBe("indisponible");
  });
});
