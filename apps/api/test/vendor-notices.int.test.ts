import "reflect-metadata";
import { randomBytes, randomUUID } from "node:crypto";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { loadConfig } from "../src/config/env.js";
import { TransactionContext } from "../src/database/transaction-context.js";
import { PrismaService } from "../src/database/prisma.service.js";
import { Account } from "../src/modules/identity/domain/account.js";
import { requireIdentifier } from "../src/modules/identity/domain/identifier.js";
import { PrismaAccountRepository } from "../src/modules/identity/infrastructure/prisma-account.repository.js";
import {
  VENDOR_NOTICE_MAILER,
  VENDOR_NOTICE_OUTBOX,
  type VendorNews,
  type VendorNoticeOutbox,
} from "../src/modules/vendors/application/ports.js";
import { ShopService } from "../src/modules/vendors/application/shop.service.js";
import { VendorNotifier } from "../src/modules/vendors/application/vendor-notifier.service.js";
import { PrismaVendorNotices } from "../src/modules/vendors/infrastructure/prisma-vendor-notices.js";
import { VendorsPersonalData } from "../src/modules/vendors/infrastructure/vendors-personal-data.js";
import { testDatabaseUrl } from "./integration-db.js";

const CTX = { ip: null, requestId: "avis" };
const MINUTE = 60_000;

class FakeMailer {
  available = true;
  fail = false;
  sent: { to: string; news: VendorNews }[] = [];
  during: () => Promise<void> = () => Promise.resolve();
  async send(to: string, news: VendorNews) {
    await this.during();
    if (this.fail) throw new Error("Brevo : réponse HTTP 500");
    this.sent.push({ to, news });
  }
}

/** Avis des décisions de l'équipe aux vendeurs (S9-T15, ADR-0078) sur une vraie base. */
describe("E-mails des décisions aux vendeurs (PostgreSQL)", () => {
  const mailer = new FakeMailer();
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let shops: ShopService;
  let notifier: VendorNotifier;
  let outbox: VendorNoticeOutbox;
  let admin: string;

  async function openAccount(verified = true) {
    const email = `avis.${randomUUID()}@exemple.ga`;
    const identifier = requireIdentifier(email);
    const account = Account.register({
      id: randomUUID(),
      firstName: "Awa",
      lastName: "Ndong",
      identifier,
      passwordHash: "$argon2id$v=19$m=19456,t=2,p=1$c2Vs$aGFjaGFnZQ",
      now: new Date(),
    });
    if (verified) account.markVerified(identifier, new Date());
    await new PrismaAccountRepository(prisma).save(account);
    return { id: account.id, email };
  }
  const apply = (accountId: string) =>
    shops.apply(
      accountId,
      {
        name: `Avis ${randomUUID().slice(0, 8)}`,
        city: "Libreville",
        phone: "077123456",
        description: "Une boutique pour essayer les avis",
      },
      CTX,
    );
  const approve = (shopId: string) =>
    shops.decide({ accountId: admin, roles: ["admin"] }, shopId, "approve", null, CTX);
  const after = (ms: number) => {
    const at = new Date(Date.now() + ms);
    notifier.clock = () => at;
    return notifier.sendPending();
  };
  const kinds = () => mailer.sent.map((m) => m.news.notices.map((n) => n.kind));

  beforeAll(async () => {
    const config = loadConfig({
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
      DATABASE_URL: testDatabaseUrl(),
      API_INTERNAL_KEY: randomBytes(32).toString("base64url"),
      PUBLIC_SITE_URL: "https://kemdia.example",
    });
    const moduleRef = await Test.createTestingModule({ imports: [AppModule.register(config)] })
      .overrideProvider(VENDOR_NOTICE_MAILER)
      .useValue(mailer)
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
    await app.init();
    prisma = app.get(PrismaService);
    shops = app.get(ShopService);
    notifier = app.get(VendorNotifier);
    outbox = app.get(VENDOR_NOTICE_OUTBOX);
    admin = (await openAccount()).id;
    await prisma.accountRole.create({ data: { accountId: admin, role: "ADMIN" } });
  });
  beforeEach(async () => {
    await prisma.vendorNotice.deleteMany();
    mailer.sent = [];
    mailer.fail = false;
    mailer.during = () => Promise.resolve();
  });
  afterAll(async () => {
    await prisma?.vendorNotice.deleteMany();
    await app?.close();
  });

  it("demande puis validation : un e-mail chacune, à l'adresse vérifiée, une seule fois", async () => {
    const vendor = await openAccount();
    const shop = await apply(vendor.id);
    expect(await after(MINUTE)).toBe(1);
    await approve(shop.id);
    // Deux passages en même temps (deux instances) : un seul e-mail
    await Promise.all([after(MINUTE), after(MINUTE)]);
    expect(await after(24 * 60 * MINUTE)).toBe(0);
    expect(kinds()).toEqual([["shop_requested"], ["shop_approved"]]);
    expect(mailer.sent[1]).toMatchObject({ to: vendor.email, news: { shopName: shop.name } });
    expect(await prisma.vendorNotice.count()).toBe(0);
  });

  it("produits réunis dans un e-mail après 10 minutes ; la dernière décision remplace l'autre", async () => {
    const shop = await apply((await openAccount()).id);
    await prisma.vendorNotice.deleteMany();
    const now = new Date();
    const add = (id: string, kind: "product_approved" | "product_rejected") =>
      outbox.add(shop.id, { kind, topic: `product:${id}`, subject: id }, now);
    await add("a", "product_rejected");
    await add("b", "product_approved");
    await add("a", "product_approved");
    expect(await after(5 * MINUTE)).toBe(0);
    expect(await after(11 * MINUTE)).toBe(1);
    expect(kinds()).toEqual([["product_approved", "product_approved"]]);
  });

  it("panne d'envoi : nouvel essai plus tard, cinq au plus, puis effacé après 7 jours", async () => {
    await apply((await openAccount()).id);
    mailer.fail = true;
    expect(await after(0)).toBe(0);
    expect(await prisma.vendorNotice.findFirst()).toMatchObject({ attempts: 1 });
    // Pas avant une minute
    mailer.fail = false;
    expect(await after(1000)).toBe(0);
    mailer.fail = true;
    for (const hours of [1, 3, 10, 35]) await after(hours * 60 * MINUTE);
    expect(await prisma.vendorNotice.findFirst()).toMatchObject({ attempts: 5 });
    await after(8 * 24 * 60 * MINUTE);
    expect(await prisma.vendorNotice.count()).toBe(0);
  });

  it("décision prise pendant l'envoi : le nouvel avis n'est pas perdu", async () => {
    const shop = await apply((await openAccount()).id);
    mailer.during = async () => {
      mailer.during = () => Promise.resolve();
      await approve(shop.id);
    };
    expect(await after(MINUTE)).toBe(1);
    expect(await after(2 * MINUTE)).toBe(1);
    expect(kinds()).toEqual([["shop_requested"], ["shop_approved"]]);
  });

  it("décision sur la boutique et sur un produit en même temps : aucun interblocage", async () => {
    // L'avis ne verrouille pas la boutique : il s'écrit pendant qu'une décision la tient
    const shop = await apply((await openAccount()).id);
    const tx = app.get(TransactionContext);
    await tx.run(async () => {
      await tx.db.$queryRaw`SELECT id FROM vendors.shops WHERE id = ${shop.id}::uuid FOR UPDATE`;
      await tx.outside(() =>
        outbox.add(shop.id, { kind: "product_approved", topic: "product:x" }, new Date()),
      );
    });
    expect(await prisma.vendorNotice.count({ where: { shopId: shop.id } })).toBe(2);
  });

  it("la tâche d'envoi est réveillée hors de la transaction ; avis annulé : rien n'est envoyé", async () => {
    const shop = await apply((await openAccount()).id);
    await prisma.vendorNotice.deleteMany();
    const tx = app.get(TransactionContext);
    const seen: boolean[] = [];
    app.get(PrismaVendorNotices).onAdded = () => void seen.push(tx.active);
    await tx.run(() =>
      outbox.add(shop.id, { kind: "image_approved", topic: "image:logo" }, new Date()),
    );
    app.get(PrismaVendorNotices).onAdded = () => undefined;
    expect(seen).toEqual([false]);
    expect(await outbox.nextAt()).not.toBeNull();
    await outbox.cancel(shop.id, "image:logo");
    expect(await outbox.nextAt()).toBeNull();
    expect(await after(60 * MINUTE)).toBe(0);
  });

  it("sans adresse vérifiée : abandonné ; compte effacé : avis effacés", async () => {
    await apply((await openAccount(false)).id);
    expect(await after(MINUTE)).toBe(0);
    expect(await prisma.vendorNotice.count()).toBe(0);
    const vendor = await openAccount();
    const shop = await apply(vendor.id);
    await shops.decide(
      { accountId: admin, roles: ["admin"] },
      shop.id,
      "reject",
      "Description trop vague",
      CTX,
    );
    expect(await prisma.vendorNotice.count()).toBe(1);
    expect(await app.get(VendorsPersonalData).export(vendor.id)).toMatchObject({
      boutique: { avis: [{ kind: "SHOP_REJECTED", reason: "Description trop vague" }] },
    });
    await app.get(VendorsPersonalData).erase(vendor.id);
    expect(await prisma.vendorNotice.count()).toBe(0);
  });
});
