import { describe, expect, it, vi } from "vitest";
import { BANNERS_TTL_MS, MAX_STALE_MS, createBannerSource } from "./api-banners";
import { bannerImageSrc, parseBannerImageFile } from "./banner-image";
import { draftFor, nextDates, siteLink } from "./presets";

vi.mock("server-only", () => ({}));

const ID = "3f1c0c58-8f0e-4a55-9d2b-0d5a3f5b7c11";
const banner = {
  id: ID,
  title: "Joyeux Noël",
  subtitle: null,
  buttonLabel: null,
  link: "/promotions",
  theme: "christmas",
  endsOn: null as string | null,
  imageVersion: null,
};
const setup = (doFetch: typeof fetch) => {
  let time = Date.parse("2026-12-26T22:59:00Z");
  const source = createBannerSource({
    url: "http://api.test",
    key: "k",
    timeoutMs: 100,
    fetch: doFetch,
    now: () => time,
  });
  return { source, later: (ms: number) => (time += ms) };
};

describe("publicités lues sur l'API", () => {
  it("gardées 60 s, puis relues ; oubliées dès que l'équipe enregistre", async () => {
    const doFetch = vi.fn(async () => Response.json({ items: [banner] }));
    const { source, later } = setup(doFetch);
    expect(await source.current()).toHaveLength(1);
    await source.current();
    expect(doFetch).toHaveBeenCalledTimes(1);
    later(BANNERS_TTL_MS);
    await source.current();
    expect(doFetch).toHaveBeenCalledTimes(2);
    source.forget();
    await source.current();
    expect(doFetch).toHaveBeenCalledTimes(3);
  });

  it("finie à minuit : plus montrée ; liste trop vieille : relue avant d'être montrée", async () => {
    let items: (typeof banner)[] = [{ ...banner, endsOn: "2026-12-26" }];
    const { source, later } = setup(vi.fn(async () => Response.json({ items })));
    expect(await source.current()).toHaveLength(1);
    later(60_000);
    expect(await source.current()).toEqual([]);
    source.forget();
    items = [banner];
    await source.current();
    items = [];
    later(BANNERS_TTL_MS + MAX_STALE_MS);
    expect(await source.current()).toEqual([]);
  });

  it("panne, réponse illisible ou lien vers un autre site : aucune publicité, jamais d'erreur", async () => {
    for (const reply of [
      async () => Promise.reject(new Error("panne")),
      async () => new Response("<html>", { status: 502 }),
      async () => new Response("pas du json"),
      async () => Response.json({ items: [{ ...banner, link: "https://pirate.example" }] }),
    ])
      expect(await setup(reply).source.current()).toEqual([]);
  });
});

describe("image, modèles et lien", () => {
  it("adresse de l'image : aller et retour, le reste est refusé", () => {
    const version = "0123456789abcdef";
    const name = (small?: boolean) => bannerImageSrc(ID, version, small).split("/").pop()!;
    expect(parseBannerImageFile(name())).toEqual({ id: ID, size: "large" });
    expect(parseBannerImageFile(name(true))).toEqual({ id: ID, size: "small" });
    for (const file of [`${ID}.webp`, `../${name()}`, `${name()}.svg`])
      expect(parseBannerImageFile(file)).toBeNull();
  });

  it("dates de la fête en cours, sinon de la prochaine", () => {
    expect(nextDates(["12-01", "12-26"], "2026-12-25")).toEqual(["2026-12-01", "2026-12-26"]);
    expect(nextDates(["12-01", "12-26"], "2026-12-27")).toEqual(["2027-12-01", "2027-12-26"]);
    expect(nextDates(["12-27", "01-10"], "2027-01-03")).toEqual(["2026-12-27", "2027-01-10"]);
    expect(nextDates(["12-27", "01-10"], "2027-01-11")).toEqual(["2027-12-27", "2028-01-10"]);
    expect(draftFor("christmas", new Date("2026-12-25T12:00:00Z"))).toMatchObject({
      endsOn: "2026-12-26",
      published: true,
    });
  });

  it("adresse de Kemdia collée en entier : seul le chemin est gardé", () => {
    expect(siteLink(" https://www.kemdia.com/promotions?tri=prix ")).toBe("/promotions?tri=prix");
    expect(siteLink("https://kemdia.com")).toBe("/");
    expect(siteLink("https://kemdia.com.pirate.example/x")).toBe(
      "https://kemdia.com.pirate.example/x",
    );
    expect(siteLink("")).toBe("");
  });
});
