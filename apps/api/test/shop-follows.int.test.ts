import "reflect-metadata";
import { randomBytes, randomUUID } from "node:crypto";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { FollowedShopsSchema } from "@kemdia/contracts";
import { AppModule } from "../src/app.module.js";
import { loadConfig } from "../src/config/env.js";
import { PrismaService } from "../src/database/prisma.service.js";
import { configureApp } from "../src/http/configure-app.js";
import { MailError } from "../src/mail/mail-error.js";
import { VisibleOffers } from "../src/modules/catalog/index.js";
import { SessionService } from "../src/modules/identity/index.js";
import { Account } from "../src/modules/identity/domain/account.js";
import { requireIdentifier } from "../src/modules/identity/domain/identifier.js";
import { PrismaAccountRepository } from "../src/modules/identity/infrastructure/prisma-account.repository.js";
import {
  FOLLOW_EMAILS_PER_DAY,
  FollowNotifier,
} from "../src/modules/vendors/application/follow-notifier.service.js";
import {
  FOLLOW_MAILER,
  NEWS_CATALOG,
  type FollowNews,
} from "../src/modules/vendors/application/ports.js";
import { PrismaFollowRepository } from "../src/modules/vendors/infrastructure/prisma-follow.repository.js";
import { VendorsPersonalData } from "../src/modules/vendors/infrastructure/vendors-personal-data.js";
import { testDatabaseUrl } from "./integration-db.js";

const INTERNAL_KEY = randomBytes(32).toString("base64url");
const URL_BASE = "/api/v1/shop-follows";
const DAY = 24 * 60 * 60_000;
/** Midi à Libreville, dans le futur (après la création des suivis). */
const noon = (days: number) => {
  const at = new Date(Date.now() + days * DAY);
  at.setUTCHours(11, 0, 0, 0);
  return at;
};

/** Boutiques suivies et e-mail des nouveautés (S9-T17, ADR-0080) sur une vraie base. */
describe("Boutiques suivies (PostgreSQL, HTTP)", () => {
  const mailer = {
    available: true,
    fail: null as Error | null,
    /** Adresse refusée par le service d'envoi */
    refused: "",
    sent: [] as { to: string; news: FollowNews }[],
    send(to: string, news: FollowNews) {
      if (this.fail) return Promise.reject(this.fail);
      if (to === this.refused)
        return Promise.reject(new MailError("Brevo : réponse HTTP 400", "refused"));
      this.sent.push({ to, news });
      return Promise.resolve();
    },
  };
  /** Produits visibles : ceux de la liste (les vraies règles de visibilité sont vérifiées à part). */
  const hidden = new Set<string>();
  const catalog = {
    visibleOffers: (ids: readonly string[]) =>
      Promise.resolve(
        ids
          .filter((id) => !hidden.has(id))
          .map((id) => ({ id, title: "Pagne", slug: "pagne", price: 5000, shopName: "Chez Awa" })),
      ),
  };
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let repo: PrismaFollowRepository;
  let notifier: FollowNotifier;

  const call = (
    method: "get" | "put" | "patch" | "post" | "delete",
    url: string,
    token?: string,
  ) => {
    const server = request(app.getHttpServer());
    const req = server[method](url).set("X-Kemdia-Internal-Key", INTERNAL_KEY);
    return token ? req.set("Authorization", `Bearer ${token}`) : req;
  };
  async function openAccount(verified = true) {
    const email = `suivi.${randomUUID()}@exemple.ga`;
    const identifier = requireIdentifier(email);
    const account = Account.register({
      id: randomUUID(),
      firstName: "Awa",
      lastName: "Ndong",
      identifier,
      passwordHash: "$argon2id$v=19$m=19456,t=2,p=1$c2Vs$aGFjaGFnZQ",
      now: new Date(),
    });
    account.markVerified(identifier, new Date());
    await new PrismaAccountRepository(prisma).save(account);
    const { token } = await app.get(SessionService).open(account);
    if (!verified)
      await prisma.account.update({
        where: { id: account.id },
        data: {
          email: null,
          emailVerifiedAt: null,
          phone: `+24107${String(Math.random()).slice(2, 9)}`,
          phoneVerifiedAt: new Date(),
        },
      });
    return { id: account.id, token, email };
  }
  async function openShop(
    status: "ACTIVE" | "SUSPENDED" = "ACTIVE",
    ownerAccountId: string = randomUUID(),
  ) {
    const id = randomUUID();
    const slug = `suivi-${id.slice(0, 8)}`;
    await prisma.shop.create({
      data: {
        id,
        slug,
        name: slug,
        nameKey: slug.replaceAll("-", " "),
        city: "Libreville",
        description: "Une boutique pour essayer le suivi",
        ownerAccountId,
        contactPhone: "+241077123456",
        status,
        statusReason: status === "SUSPENDED" ? "Essai de suspension" : null,
        reviewedBy: randomUUID(),
        reviewedAt: new Date(),
        submittedAt: new Date(),
      },
    });
    return { id, slug };
  }
  const follow = (slug: string, token: string) => call("put", `${URL_BASE}/${slug}`, token);
  const list = async (token: string) =>
    FollowedShopsSchema.parse((await call("get", URL_BASE, token).expect(200)).body);
  const pass = (at: Date) => {
    notifier.clock = () => at;
    return notifier.sendPending();
  };

  beforeAll(async () => {
    const config = loadConfig({
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
      DATABASE_URL: testDatabaseUrl(),
      API_INTERNAL_KEY: INTERNAL_KEY,
      PUBLIC_SITE_URL: "https://kemdia.example",
    });
    const moduleRef = await Test.createTestingModule({ imports: [AppModule.register(config)] })
      .overrideProvider(FOLLOW_MAILER)
      .useValue(mailer)
      .overrideProvider(NEWS_CATALOG)
      .useValue(catalog)
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
    configureApp(app, config);
    await app.init();
    prisma = app.get(PrismaService);
    repo = app.get(PrismaFollowRepository);
    notifier = app.get(FollowNotifier);
  });
  beforeEach(async () => {
    await prisma.follower.deleteMany();
    mailer.sent = [];
    mailer.fail = null;
    mailer.refused = "";
    hidden.clear();
  });
  afterAll(async () => {
    await prisma?.follower.deleteMany();
    await app?.close();
  });

  it("suivre, revoir sa liste, ne plus suivre ; boutique inconnue ou suspendue refusée ; session obligatoire", async () => {
    const client = await openAccount();
    const shop = await openShop();
    await follow(shop.slug, client.token).expect(200, { following: true, emails: true });
    // Deux fois : sans effet
    await follow(shop.slug, client.token).expect(200);
    expect(await list(client.token)).toMatchObject({
      emails: true,
      items: [{ slug: shop.slug, official: false, logoVersion: null }],
    });
    expect((await list((await openAccount()).token)).items).toEqual([]);

    await call("delete", `${URL_BASE}/${shop.slug}`, client.token).expect(200, {
      following: false,
      emails: true,
    });
    await call("get", `${URL_BASE}/${shop.slug}`, client.token).expect(200, {
      following: false,
      emails: true,
    });

    await follow((await openShop("SUSPENDED")).slug, client.token).expect(404);
    await follow("inconnue", client.token).expect(404);
    // Boutique officielle : pas d'annonce de nouveautés
    await follow("kemdia", client.token).expect(404);
    await call("get", URL_BASE).expect(401);
    await call("put", `${URL_BASE}/${shop.slug}`).expect(401);
  });

  it("200 boutiques au plus ; le vendeur voit un nombre, jamais des noms", async () => {
    const owner = await openAccount();
    const shop = await openShop("ACTIVE", owner.id);
    const client = await openAccount();
    await follow(shop.slug, client.token).expect(200);
    await call("get", "/api/v1/vendors/shop/followers", owner.token).expect(200, { count: 1 });
    await call("get", "/api/v1/vendors/shop/followers", client.token).expect(404);

    await prisma.shopFollow.createMany({
      data: Array.from({ length: 199 }, () => ({
        accountId: client.id,
        shopId: randomUUID(),
        createdAt: new Date(),
      })),
    });
    const refused = await follow((await openShop()).slug, client.token).expect(409);
    expect(refused.body).toMatchObject({ code: "TROP_DE_BOUTIQUES_SUIVIES" });
  });

  it("e-mail : après un jour, un par semaine, une seule fois même à deux instances", async () => {
    const client = await openAccount();
    const shop = await openShop();
    const old = randomUUID();
    await repo.published(shop.id, old, new Date(Date.now() - DAY));
    await follow(shop.slug, client.token).expect(200);
    const [first, second] = [randomUUID(), randomUUID()];
    await repo.published(shop.id, first, noon(1));
    // Trop récent
    expect(await pass(new Date(noon(1).getTime() + 60_000))).toBe(0);
    await repo.published(shop.id, second, new Date(noon(2).getTime() - 5 * 60_000));
    // Un produit corrigé puis validé de nouveau n'est pas une nouveauté
    await repo.published(shop.id, old, noon(1));
    const both = await Promise.all([pass(noon(2)), pass(noon(2))]);
    expect(both[0] + both[1]).toBe(1);
    expect(mailer.sent[0]!.to).toBe(client.email);
    expect(mailer.sent[0]!.news.products.map((p) => p.id)).toEqual([second, first]);

    await repo.published(shop.id, randomUUID(), noon(3));
    expect(await pass(noon(5))).toBe(0);
    expect(await pass(noon(10))).toBe(1);
    expect(mailer.sent[1]!.news.products).toHaveLength(1);
  });

  it("la nuit rien ; panne : réessayé ensuite ; produit caché : rien, sans bloquer la suite", async () => {
    const client = await openAccount();
    const shop = await openShop();
    await follow(shop.slug, client.token).expect(200);
    const product = randomUUID();
    await repo.published(shop.id, product, noon(1));
    const night = noon(3);
    night.setUTCHours(1);
    expect(await pass(night)).toBe(0);

    mailer.fail = new MailError("Brevo : réponse HTTP 429", "down");
    expect(await pass(noon(3))).toBe(0);
    mailer.fail = null;
    hidden.add(product);
    expect(await pass(noon(4))).toBe(0);
    hidden.clear();
    const next = randomUUID();
    await repo.published(shop.id, next, noon(5));
    // Aucun e-mail n'est parti : pas d'attente d'une semaine
    expect(await pass(noon(6))).toBe(1);
    expect(mailer.sent[0]!.news.products.map((p) => p.id)).toEqual([next]);
  });

  it("adresse refusée : les autres clients reçoivent ; réponse trop tardive : jamais envoyé deux fois", async () => {
    const shop = await openShop();
    const clients = [await openAccount(), await openAccount(), await openAccount()];
    for (const client of clients) await follow(shop.slug, client.token).expect(200);
    await repo.published(shop.id, randomUUID(), noon(1));
    mailer.refused = [...clients].sort((a, b) => a.id.localeCompare(b.id))[0]!.email;
    expect(await pass(noon(3))).toBe(2);
    expect(await pass(noon(4))).toBe(0);

    await repo.published(shop.id, randomUUID(), noon(9));
    mailer.fail = new MailError("Brevo : délai dépassé", "unknown");
    expect(await pass(noon(11))).toBe(0);
    mailer.fail = null;
    // Le premier est peut-être parti : seuls les deux autres reçoivent
    mailer.refused = "";
    expect(await pass(noon(12))).toBe(2);
  });

  it("panne de la base pendant la préparation : rien n'est perdu", async () => {
    const client = await openAccount();
    const shop = await openShop();
    await follow(shop.slug, client.token).expect(200);
    await repo.published(shop.id, randomUUID(), noon(1));
    const real = catalog.visibleOffers;
    catalog.visibleOffers = () => Promise.reject(new Error("base injoignable"));
    expect(await pass(noon(3))).toBe(0);
    catalog.visibleOffers = real;
    expect(await pass(noon(3))).toBe(1);
  });

  it("arrêt par le lien de l'e-mail, sans session ; remise en marche sans l'arriéré", async () => {
    const client = await openAccount();
    const shop = await openShop();
    await follow(shop.slug, client.token).expect(200);
    const { unsubscribeToken } = await prisma.follower.findUniqueOrThrow({
      where: { accountId: client.id },
    });
    const stop = (token: string) => call("post", `${URL_BASE}/unsubscribe`).send({ token });
    await stop(unsubscribeToken).expect(204);
    await stop(randomUUID()).expect(404);
    await stop("x").expect(400);
    expect(await list(client.token)).toMatchObject({ emails: false, items: [{ slug: shop.slug }] });
    await repo.published(shop.id, randomUUID(), new Date());
    expect(await pass(noon(3))).toBe(0);

    await call("patch", URL_BASE, client.token).send({ emails: true }).expect(200);
    expect(await pass(noon(3))).toBe(0);
    await repo.published(shop.id, randomUUID(), noon(1));
    expect(await pass(noon(3))).toBe(1);
  });

  it("100 e-mails par jour au plus ; sans adresse vérifiée : rien", async () => {
    const shop = await openShop();
    const phoneOnly = await openAccount(false);
    await follow(shop.slug, phoneOnly.token).expect(200);
    await repo.published(shop.id, randomUUID(), noon(1));
    expect(await pass(noon(3))).toBe(0);

    const client = await openAccount();
    await follow(shop.slug, client.token).expect(200);
    await prisma.follower.createMany({
      data: Array.from({ length: FOLLOW_EMAILS_PER_DAY }, () => ({
        accountId: randomUUID(),
        unsubscribeToken: randomUUID(),
        newsUntil: new Date(),
        createdAt: new Date(),
        lastEmailAt: new Date(noon(3).getTime() - 60_000),
      })),
    });
    expect(await pass(noon(3))).toBe(0);
    expect(await pass(noon(5))).toBe(1);
  });

  it("données personnelles : dans la copie, effacées avec le compte (client sans boutique)", async () => {
    const client = await openAccount();
    const shop = await openShop();
    await follow(shop.slug, client.token).expect(200);
    const data = app.get(VendorsPersonalData);
    const copy = await data.export(client.id);
    expect(copy).toMatchObject({
      boutique: null,
      suivi: { emails: true, boutiques: [{ nom: shop.slug }] },
    });
    expect(JSON.stringify(copy)).not.toContain("oken");
    await data.erase(client.id);
    expect(await prisma.shopFollow.count()).toBe(0);
  });

  it("produits visibles : mêmes règles que le site", async () => {
    const offers = app.get(VisibleOffers);
    const live = await prisma.product.findFirst({
      where: {
        status: "PUBLISHED",
        shopSuspended: false,
        listing: { status: "PUBLISHED", mergedIntoId: null },
      },
      select: { id: true, shopId: true, listing: { select: { slug: true } } },
    });
    if (!live) return;
    expect(await offers.visibleOffers([randomUUID(), live.id])).toMatchObject([
      { id: live.id, slug: live.listing.slug },
    ]);
    await prisma.seller.update({ where: { shopId: live.shopId }, data: { active: false } });
    expect(await offers.visibleOffers([live.id])).toEqual([]);
    await prisma.seller.update({ where: { shopId: live.shopId }, data: { active: true } });
    expect(await offers.visibleOffers([])).toEqual([]);
  });
});
