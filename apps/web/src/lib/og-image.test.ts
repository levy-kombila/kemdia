import sharp from "sharp";
import { expect, it, vi } from "vitest";

const fetchVendorImage = vi.hoisted(() => vi.fn());
vi.mock("@/lib/catalog/api-vendor-image", () => ({ fetchVendorImage }));
vi.mock("@/lib/config/server-config", () => ({ catalogSource: () => ({}) }));
const { ogFonts, previewResponse, publicImageAsPng } = await import("./og-image");

const ID = "0e2e0000-0000-4000-8000-0000000000c1";

it("photo d'un vendeur : demandée à l'API, convertie en PNG (S9-T11)", async () => {
  const webp = await sharp({ create: { width: 40, height: 30, channels: 3, background: "red" } })
    .webp()
    .toBuffer();
  fetchVendorImage.mockImplementationOnce(async () => ({ status: 200, bytes: webp, etag: null }));
  expect(await publicImageAsPng(`/images/v/${ID}.webp`, 50)).toMatch(/^data:image\/png;base64,/);
  expect(fetchVendorImage).toHaveBeenCalledWith({}, ID, "small", null);
});

it("photo retirée ou adresse inventée : aperçu sans photo, jamais d'erreur", async () => {
  fetchVendorImage.mockImplementationOnce(async () => ({ status: 404 }));
  expect(await publicImageAsPng(`/images/v/${ID}.webp`, 50)).toBeNull();
  expect(await publicImageAsPng("/images/v/autre.webp", 50)).toBeNull();
  expect(await publicImageAsPng("/images/../secret", 50)).toBeNull();
});

it("police de Kemdia présente dans public/ (copié dans l'image Docker)", async () => {
  expect(await ogFonts()).toHaveLength(2);
});

it("aperçu gardé 5 minutes ; page inconnue : 404 ; un échec n'est pas gardé", async () => {
  const make = vi.fn(async () => new Response("png"));
  const read = async (now: number) => (await previewResponse("a", make, now)).text();
  expect(await Promise.all([read(0), read(1)])).toEqual(["png", "png"]);
  expect(make).toHaveBeenCalledTimes(1);
  await read(5 * 60_000 + 1);
  expect(make).toHaveBeenCalledTimes(2);

  expect((await previewResponse("inconnue", async () => null)).status).toBe(404);

  const failing = async () => {
    throw new Error("panne");
  };
  await expect(previewResponse("b", failing)).rejects.toThrow("panne");
  expect((await previewResponse("b", make)).status).toBe(200);
});
