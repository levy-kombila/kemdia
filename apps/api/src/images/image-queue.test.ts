import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { SharpImageProcessor } from "../modules/catalog/infrastructure/sharp-image-processor.js";
import { SharpAvatarProcessor } from "../modules/identity/infrastructure/sharp-avatar-processor.js";
import { SharpBannerProcessor } from "../modules/marketing/infrastructure/sharp-banner-processor.js";
import { SharpKycImageProcessor } from "../modules/vendors/infrastructure/kyc-image-processor.js";
import { SharpShopImageProcessor } from "../modules/vendors/infrastructure/sharp-shop-image-processor.js";
import { MAX_AVATARS, MAX_IMAGES, inImageQueue } from "./image-queue.js";

const solid = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "red" } });
const shop = new SharpShopImageProcessor();
const PROCESSORS: [string, (bytes: Uint8Array) => Promise<unknown>, string][] = [
  ["produit", (b) => new SharpImageProcessor().process(b), "IMAGE_TROP_GRANDE"],
  ["profil", (b) => new SharpAvatarProcessor().process(b), "PHOTO_INVALIDE"],
  ["publicité", (b) => new SharpBannerProcessor().process(b), "IMAGE_PUBLICITE_INVALIDE"],
  ["pièce d'identité", (b) => new SharpKycImageProcessor().process(b), "IMAGE_TROP_GRANDE"],
  ["couverture", (b) => shop.process("cover", b), "IMAGE_TROP_GRANDE"],
];

describe("File commune des images (S9-T13)", () => {
  it.each(PROCESSORS)("%s : passe par la file commune", async (_name, process) => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    const all = Array.from({ length: MAX_IMAGES }, () => inImageQueue(() => gate));
    const photo = await solid(1600, 900).jpeg().toBuffer();
    await expect(process(new Uint8Array(photo))).rejects.toMatchObject({
      code: "TROP_DE_REQUETES",
      retryAfterSeconds: 5,
    });
    release();
    await Promise.all(all);
    await expect(process(new Uint8Array(photo))).resolves.toBeDefined();
  });

  it.each(PROCESSORS)("%s : images trop lourdes à décoder refusées", async (_n, process, code) => {
    for (const heavy of [
      solid(5200, 2900).jpeg({ progressive: true }),
      solid(2600, 1600).png({ progressive: true }),
      solid(5200, 2900).png(),
      solid(2600, 1600).webp({ lossless: true, effort: 0 }),
    ]) {
      const bytes = new Uint8Array(await heavy.toBuffer());
      await expect(process(bytes)).rejects.toMatchObject({ code });
    }
    // Une photo de téléphone de 15 mégapixels passe
    const phone = await solid(5200, 2900).jpeg().toBuffer();
    await expect(process(new Uint8Array(phone))).resolves.toBeDefined();
  });

  it("photos de profil : deux places au plus, les vendeurs gardent les autres ; un échec libère la place", async () => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    const first = inImageQueue(() => gate, "avatar");
    const failing = expect(
      inImageQueue(() => Promise.reject(new Error("illisible")), "avatar"),
    ).rejects.toThrow("illisible");
    expect(MAX_AVATARS).toBe(2);
    await expect(inImageQueue(() => gate, "avatar")).rejects.toMatchObject({
      code: "TROP_DE_REQUETES",
    });
    const vendor = inImageQueue(() => Promise.resolve("vendeur"));
    release();
    await first;
    await failing;
    await expect(vendor).resolves.toBe("vendeur");
    await expect(inImageQueue(() => Promise.resolve("ok"), "avatar")).resolves.toBe("ok");
  });

  it("attente de plus de 15 secondes : refusée sans décoder", async () => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    const first = inImageQueue(() => gate);
    const work = vi.fn(() => Promise.resolve());
    const late = expect(inImageQueue(work)).rejects.toMatchObject({ code: "TROP_DE_REQUETES" });
    // La première est en cours de traitement
    await Promise.resolve();
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now + 16_000);
    release();
    await first;
    await late;
    clock.mockRestore();
    expect(work).not.toHaveBeenCalled();
  });
});
