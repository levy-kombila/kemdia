import "reflect-metadata";
import { randomBytes, randomUUID } from "node:crypto";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import sharp from "sharp";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  PendingShopImageListSchema,
  PublicShopSchema,
  ShopImagesSchema,
  type ShopImageDecision,
} from "@kemdia/contracts";
import { AppModule } from "../src/app.module.js";
import { loadConfig } from "../src/config/env.js";
import { PrismaService } from "../src/database/prisma.service.js";
import { configureApp } from "../src/http/configure-app.js";
import { SessionService } from "../src/modules/identity/index.js";
import { Account } from "../src/modules/identity/domain/account.js";
import { requireIdentifier } from "../src/modules/identity/domain/identifier.js";
import { PrismaAccountRepository } from "../src/modules/identity/infrastructure/prisma-account.repository.js";
import { testDatabaseUrl } from "./integration-db.js";
import { confirmSecondFactor } from "./second-factor-helper.js";

const INTERNAL_KEY = randomBytes(32).toString("base64url");
const MINE = "/api/v1/vendors/shop/images";
const ADMIN = "/api/v1/admin/shop-images";

const picture = (width: number, height: number, background: string) =>
  sharp({ create: { width, height, channels: 3, background } })
    .withExif({ IFD0: { Copyright: "secret" } })
    .jpeg()
    .toBuffer();

/** Logo et couverture des boutiques (S9-T12, ADR-0075) sur une vraie base. */
describe("Images des boutiques (PostgreSQL, HTTP)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let staff: string;
  let vendor: { token: string; shopId: string; slug: string };
  const shops: string[] = [];

  const call = (method: "get" | "post" | "delete", url: string, token?: string) => {
    const server = request(app.getHttpServer());
    const req = server[method](url).set("X-Kemdia-Internal-Key", INTERNAL_KEY);
    return token ? req.set("Authorization", `Bearer ${token}`) : req;
  };

  async function openAccount(role?: "CATALOG" | "SUPPORT" | "VENDOR") {
    const identifier = requireIdentifier(`img.${randomUUID()}@exemple.ga`);
    const now = new Date();
    const account = Account.register({
      id: randomUUID(),
      firstName: "Awa",
      lastName: "Ndong",
      identifier,
      passwordHash: "$argon2id$v=19$m=19456,t=2,p=1$c2Vs$aGFjaGFnZQ",
      now,
    });
    account.markVerified(identifier, now);
    await new PrismaAccountRepository(prisma).save(account);
    if (role) await prisma.accountRole.create({ data: { accountId: account.id, role } });
    const { token } = await app.get(SessionService).open(account);
    if (role && role !== "VENDOR") await confirmSecondFactor(prisma, account.id);
    return { id: account.id, token };
  }

  async function openShop(ownerId: string) {
    const id = randomUUID();
    const slug = `img-${id.slice(0, 8)}`;
    const now = new Date();
    const place = { name: slug, slug, city: "Libreville" };
    const description = "Une boutique pour essayer les images";
    await prisma.shop.create({
      data: {
        ...place,
        id,
        description,
        ownerAccountId: ownerId,
        nameKey: slug.replaceAll("-", " "),
        contactPhone: "+241077123456",
        status: "ACTIVE",
        reviewedBy: randomUUID(),
        reviewedAt: now,
        submittedAt: now,
      },
    });
    await prisma.seller.create({ data: { ...place, shopId: id, description } });
    shops.push(id);
    return { shopId: id, slug };
  }

  const send = (kind: string, bytes: Buffer, token = vendor.token, type = "image/jpeg") =>
    call("post", `${MINE}/${kind}`, token).set("Content-Type", type).send(bytes);
  const mine = async () =>
    ShopImagesSchema.parse((await call("get", MINE, vendor.token).expect(200)).body);
  const publicShop = async () =>
    PublicShopSchema.parse((await call("get", `/api/v1/shops/${vendor.slug}`).expect(200)).body);
  const decide = (kind: string, body: ShopImageDecision, token = staff) =>
    call("post", `${ADMIN}/${vendor.shopId}/${kind}/decision`, token).send(body);

  beforeAll(async () => {
    const config = loadConfig({
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
      DATABASE_URL: testDatabaseUrl(),
      API_INTERNAL_KEY: INTERNAL_KEY,
      PUBLIC_SITE_URL: "https://kemdia.example",
    });
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.register(config)],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
    configureApp(app, config);
    await app.init();
    prisma = app.get(PrismaService);
    staff = (await openAccount("CATALOG")).token;
  });
  beforeEach(async () => {
    const owner = await openAccount("VENDOR");
    vendor = { token: owner.token, ...(await openShop(owner.id)) };
  });
  afterAll(async () => {
    await prisma?.seller.deleteMany({ where: { shopId: { in: shops } } });
    await prisma?.shop.deleteMany({ where: { id: { in: shops } } });
    await app?.close();
  });

  it("proposer, valider, remplacer, retirer : jamais publique avant l'accord de l'équipe", async () => {
    await send("logo", await picture(900, 600, "red")).expect(200);
    const draft = (await mine()).logo.draft!;
    expect(draft).toMatchObject({ reason: null });
    // Pas encore publique
    const url = `/api/v1/shop-images/${vendor.slug}/logo`;
    await call("get", url).expect(404);
    expect((await publicShop()).logoVersion).toBeNull();
    await call("get", `${MINE}/logo/draft`, vendor.token).expect(200);
    await call("get", `${MINE}/logo/live`, vendor.token).expect(404);
    const pending = PendingShopImageListSchema.parse(
      (await call("get", ADMIN, staff).expect(200)).body,
    ).items;
    expect(pending).toContainEqual(
      expect.objectContaining({ shopId: vendor.shopId, kind: "logo", version: draft.version }),
    );
    await call("get", `${ADMIN}/${vendor.shopId}/logo`, staff).expect(200);

    await decide("logo", { decision: "approve", version: draft.version }).expect(200);
    expect((await mine()).logo).toEqual({ version: draft.version, draft: null });
    expect((await publicShop()).logoVersion).toBe(draft.version);
    const shown = await call("get", url).expect(200);
    const meta = await sharp(shown.body as Buffer).metadata();
    expect(meta).toMatchObject({ format: "webp", width: 400, height: 400 });
    expect(meta.exif).toBeUndefined();
    await call("get", url)
      .set("If-None-Match", shown.headers.etag as string)
      .expect(304);

    // La même image n'est pas à revalider ; une autre attend, l'ancienne reste en ligne
    await send("logo", await picture(900, 600, "red")).expect(200);
    expect((await mine()).logo.draft).toBeNull();
    await send("logo", await picture(900, 600, "blue")).expect(200);
    expect((await publicShop()).logoVersion).toBe(draft.version);

    // Le vendeur change d'avis et renvoie l'image déjà en ligne : l'autre n'est plus à examiner
    await send("logo", await picture(900, 600, "red")).expect(200);
    expect((await mine()).logo).toEqual({ version: draft.version, draft: null });

    await call("delete", `${MINE}/logo`, vendor.token).expect(200);
    await call("get", url).expect(404);
    expect((await publicShop()).logoVersion).toBeNull();
    await call("delete", `${MINE}/logo`, vendor.token).expect(404);
    const events = await prisma.auditEvent.findMany({
      where: { action: "shop.image_changed", targetId: vendor.shopId },
      orderBy: { occurredAt: "asc" },
    });
    expect(events.map((e) => (e.details as { change: string }).change).sort()).toEqual([
      "approved",
      "proposed",
      "proposed",
      "removed",
      "withdrawn",
    ]);
  });

  it("refuser avec un motif ; une image changée ou déjà examinée n'est jamais décidée", async () => {
    await send("cover", await picture(2000, 900, "green")).expect(200);
    const first = (await mine()).cover.draft!.version;
    await send("cover", await picture(2000, 900, "navy")).expect(200);
    const second = (await mine()).cover.draft!.version;
    const stale = await decide("cover", { decision: "approve", version: first }).expect(409);
    expect(stale.body).toMatchObject({ code: "IMAGE_BOUTIQUE_MODIFIEE" });
    await decide("cover", { decision: "reject", version: second, reason: "non" }).expect(422);
    const reason = "Photo trop floue pour être publiée";
    await decide("cover", { decision: "reject", version: second, reason }).expect(200);
    expect((await mine()).cover).toMatchObject({ version: null, draft: { reason } });
    await decide("cover", { decision: "approve", version: second }).expect(409);
    // Deux décisions simultanées : une seule passe
    await send("cover", await picture(2000, 900, "gold")).expect(200);
    const third = (await mine()).cover.draft!.version;
    const statuses = await Promise.all(
      [1, 2].map(
        async () => (await decide("cover", { decision: "approve", version: third })).status,
      ),
    );
    expect(statuses.sort()).toEqual([200, 409]);
    const shown = await call("get", `/api/v1/shop-images/${vendor.slug}/cover`).expect(200);
    expect(await sharp(shown.body as Buffer).metadata()).toMatchObject({
      width: 1600,
      height: 400,
    });
  });

  it("droits : chacun sa boutique, équipe avec double authentification, jamais pour soi", async () => {
    await send("logo", await picture(300, 300, "red")).expect(200);
    const { version } = (await mine()).logo.draft!;
    const support = (await openAccount("SUPPORT")).token;
    const image = `${ADMIN}/${vendor.shopId}/logo`;
    for (const [method, url] of [
      ["get", ADMIN],
      ["get", image],
      ["post", `${image}/decision`],
    ] as const) {
      await call(method, url).expect(401);
      for (const token of [support, vendor.token]) await call(method, url, token).expect(403);
    }
    await call("post", `${MINE}/logo`).expect(401);
    // Un compte sans boutique
    await send("logo", await picture(300, 300, "red"), support).expect(404);

    // Membre de l'équipe et vendeur à la fois
    const both = await openAccount("CATALOG");
    const own = await openShop(both.id);
    await send("logo", await picture(300, 300, "red"), both.token).expect(200);
    const refused = await call("post", `${ADMIN}/${own.shopId}/logo/decision`, both.token)
      .send({ decision: "approve", version })
      .expect(403);
    expect(refused.body).toMatchObject({ code: "BOUTIQUE_SUR_SOI_INTERDITE" });
  });

  it("fichier piégé, trop petit, boutique suspendue : refusés, plus rien de public", async () => {
    await send("logo", Buffer.from("<svg onload=alert(1)>")).expect(415);
    await send("logo", await picture(100, 100, "red")).expect(422);
    await send("cover", await picture(700, 300, "red")).expect(422);
    // Image géante dans un petit fichier
    const huge = await sharp({
      create: { width: 5000, height: 4000, channels: 3, background: "red" },
    })
      .png({ progressive: true })
      .toBuffer();
    await send("cover", huge, vendor.token, "image/png").expect(413);
    await send("banniere", await picture(700, 300, "red")).expect(400);
    await send("logo", await picture(300, 300, "red")).expect(200);
    const { version } = (await mine()).logo.draft!;
    await decide("logo", { decision: "approve", version }).expect(200);

    await prisma.shop.update({
      where: { id: vendor.shopId },
      data: { status: "SUSPENDED", statusReason: "Essai de suspension" },
    });
    await call("get", `/api/v1/shop-images/${vendor.slug}/logo`).expect(404);
    const inactive = await send("logo", await picture(300, 300, "blue")).expect(403);
    expect(inactive.body).toMatchObject({ code: "BOUTIQUE_INACTIVE" });
    await call("delete", `${MINE}/logo`, vendor.token).expect(200);
  });
});
