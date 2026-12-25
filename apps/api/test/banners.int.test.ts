import "reflect-metadata";
import { randomBytes, randomUUID } from "node:crypto";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import sharp from "sharp";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AdminBannerSchema, BannerListSchema, type BannerRequest } from "@kemdia/contracts";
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
const body: BannerRequest = {
  title: "Joyeux Noël",
  subtitle: "Des idées cadeaux",
  buttonLabel: "Voir",
  link: "/categories",
  theme: "christmas",
  startsOn: null,
  endsOn: null,
  published: true,
};
const BASE = "/api/v1/admin/banners";

/** Publicités de l'accueil (S9-T07, ADR-0070) sur une vraie base. */
describe("Publicités (PostgreSQL, HTTP)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let staff: string;

  const call = (method: "get" | "post" | "put" | "delete", url: string, token?: string) => {
    const server = request(app.getHttpServer());
    const req = server[method](url).set("X-Kemdia-Internal-Key", INTERNAL_KEY);
    return token ? req.set("Authorization", `Bearer ${token}`) : req;
  };
  async function openSession(role?: "CATALOG" | "SUPPORT", confirmed = true): Promise<string> {
    const identifier = requireIdentifier(`pub.${randomUUID()}@exemple.ga`);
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
    if (role && confirmed) await confirmSecondFactor(prisma, account.id);
    return token;
  }
  const create = async (change: Partial<BannerRequest> = {}) =>
    AdminBannerSchema.parse(
      (
        await call("post", BASE, staff)
          .send({ ...body, ...change })
          .expect(201)
      ).body,
    );
  const visible = async () =>
    BannerListSchema.parse((await call("get", "/api/v1/banners").expect(200)).body).items;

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
    staff = await openSession("CATALOG");
  });
  beforeEach(() => prisma.banner.deleteMany());
  afterAll(async () => {
    await prisma?.banner.deleteMany();
    await app?.close();
  });

  it("réservé à l'équipe Catalogue avec la double authentification", async () => {
    const { id } = await create();
    const client = await openSession();
    const support = await openSession("SUPPORT");
    const unconfirmed = await openSession("CATALOG", false);
    for (const [method, url] of [
      ["get", BASE],
      ["post", BASE],
      ["put", `${BASE}/${id}`],
      ["delete", `${BASE}/${id}`],
      ["post", `${BASE}/${id}/image`],
      ["delete", `${BASE}/${id}/image`],
      ["get", `${BASE}/${id}/image/large`],
    ] as const) {
      await call(method, url).expect(401);
      for (const token of [client, support, unconfirmed])
        await call(method, url, token).expect(403);
    }
    expect(await prisma.banner.count()).toBe(1);
  });

  it("créer, modifier, retirer, supprimer : l'accueil suit, tout est journalisé", async () => {
    const banner = await create();
    expect(banner.state).toBe("live");
    await create({ title: "Brouillon", published: false });
    await create({ title: "L'an prochain", startsOn: "2099-01-01" });
    await create({ title: "Finie", endsOn: "2020-01-01" });
    const [shown, ...others] = await visible();
    expect(others).toEqual([]);
    expect(shown).toMatchObject({ id: banner.id, title: "Joyeux Noël" });

    const url = `${BASE}/${banner.id}`;
    await call("put", url, staff)
      .send({ ...body, published: false })
      .expect(200);
    expect(await visible()).toEqual([]);
    await call("delete", url, staff).expect(204);
    await call("delete", url, staff).expect(404);
    const events = await prisma.auditEvent.findMany({
      where: { action: "banner.changed", targetId: banner.id },
    });
    expect(events.map((e) => (e.details as { change: string }).change).sort()).toEqual([
      "created",
      "deleted",
      "updated",
    ]);
  });

  it("refuse un lien vers un autre site et plus de 30 publicités, même envoyées ensemble", async () => {
    const refused = await call("post", BASE, staff)
      .send({ ...body, link: "https://pirate.example" })
      .expect(422);
    expect(refused.body).toMatchObject({ code: "PUBLICITE_INVALIDE" });
    const now = new Date();
    await prisma.banner.createMany({
      data: Array.from({ length: 29 }, () => ({
        id: randomUUID(),
        title: "Ancienne",
        theme: "SALES" as const,
        published: false,
        createdAt: now,
        updatedAt: now,
      })),
    });
    const statuses = await Promise.all(
      [1, 2, 3].map(async () => (await call("post", BASE, staff).send(body)).status),
    );
    expect(statuses.sort()).toEqual([201, 409, 409]);
  });

  it("image : réencodée sans métadonnées, publique seulement en ligne, retirée avec la publicité", async () => {
    const { id } = await create();
    const picture = await sharp({
      create: { width: 2000, height: 1000, channels: 3, background: "#0a7d46" },
    })
      .withExif({ IFD0: { Copyright: "secret" } })
      .jpeg()
      .toBuffer();
    const send = (bytes: Buffer, type = "image/jpeg") =>
      call("post", `${BASE}/${id}/image`, staff).set("Content-Type", type).send(bytes);

    const updated = AdminBannerSchema.parse((await send(picture).expect(200)).body);
    expect(updated.imageVersion).toMatch(/^[0-9a-f]{16}$/);
    const large = await call("get", `/api/v1/banners/${id}/image/large`).expect(200);
    expect(large.headers["content-type"]).toBe("image/webp");
    const meta = await sharp(large.body as Buffer).metadata();
    expect(meta).toMatchObject({ format: "webp", width: 1600, height: 800 });
    expect(meta.exif).toBeUndefined();
    const small = await call("get", `/api/v1/banners/${id}/image/small`).expect(200);
    expect((await sharp(small.body as Buffer).metadata()).width).toBe(800);
    await call("get", `/api/v1/banners/${id}/image/large`)
      .set("If-None-Match", large.headers.etag as string)
      .expect(304);

    // Fichier piégé ou trop petit : refusé, l'image d'avant reste
    expect((await send(Buffer.from("<svg onload=alert(1)>")).expect(422)).body).toMatchObject({
      code: "IMAGE_PUBLICITE_INVALIDE",
    });
    const tiny = await sharp({
      create: { width: 100, height: 100, channels: 3, background: "red" },
    })
      .png()
      .toBuffer();
    await send(tiny, "image/png").expect(422);
    expect((await visible())[0]?.imageVersion).toBe(updated.imageVersion);

    await call("put", `${BASE}/${id}`, staff)
      .send({ ...body, published: false })
      .expect(200);
    await call("get", `/api/v1/banners/${id}/image/large`).expect(404);
    await call("get", `${BASE}/${id}/image/large`, staff).expect(200);

    await call("delete", `${BASE}/${id}/image`, staff).expect(200);
    await call("get", `${BASE}/${id}/image/large`, staff).expect(404);
    await send(picture).expect(200);
    await call("delete", `${BASE}/${id}`, staff).expect(204);
    expect(await prisma.bannerImage.count()).toBe(0);
  });
});
