import "reflect-metadata";
import { randomBytes, randomUUID } from "node:crypto";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { demoCatalog } from "@kemdia/contracts/demo";
import {
  AvailabilityResponseSchema,
  KEMDIA_SHOP_ID,
  ProblemDetailsSchema,
  ShopDeletionSchema,
  ShopSchema,
  VendorProductSchema,
  type VendorProduct,
} from "@kemdia/contracts";
import { AppModule } from "../src/app.module.js";
import { loadConfig } from "../src/config/env.js";
import { PrismaService } from "../src/database/prisma.service.js";
import { configureApp } from "../src/http/configure-app.js";
import {
  importCatalog,
  prepareDemoCatalog,
} from "../src/modules/catalog/infrastructure/demo-catalog.js";
import { PrismaCategoryRepository } from "../src/modules/catalog/infrastructure/prisma-category.repository.js";
import { PrismaProductRepository } from "../src/modules/catalog/infrastructure/prisma-product.repository.js";
import { SessionService } from "../src/modules/identity/index.js";
import { Account } from "../src/modules/identity/domain/account.js";
import { requireIdentifier } from "../src/modules/identity/domain/identifier.js";
import { PrismaAccountRepository } from "../src/modules/identity/infrastructure/prisma-account.repository.js";
import { testDatabaseUrl } from "./integration-db.js";
import { confirmSecondFactor } from "./second-factor-helper.js";

/**
 * Fermeture définitive d'une boutique sur une VRAIE base (S9-T20, ADR-0083), par HTTP : tout est effacé, rien ne l'est
 * en cas de refus, et une fiche vendue par une autre boutique reste en ligne. Le refus d'une boutique qui a une commande
 * est vérifié dans vendor-orders.int.test.ts.
 */
const INTERNAL_KEY = randomBytes(32).toString("base64url");

const matches = <T>(schema: z.ZodType<T>, body: unknown): T => {
  const result = schema.safeParse(body);
  if (!result.success) throw new Error(z.prettifyError(result.error));
  return result.data;
};
const codeOf = (body: unknown) => matches(ProblemDetailsSchema, body).code;

type Session = { token: string; accountId: string };

describe("Fermeture définitive d'une boutique (PostgreSQL, HTTP)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let admin: Session;
  let moderator: Session;
  let vendor: Session;
  let shopId = "";
  let categoryId = "";

  const call = (method: "get" | "post" | "put" | "patch", url: string, token?: string) => {
    const server = request(app.getHttpServer());
    const req =
      method === "get"
        ? server.get(url)
        : method === "post"
          ? server.post(url)
          : method === "put"
            ? server.put(url)
            : server.patch(url);
    const withKey = req.set("X-Kemdia-Internal-Key", INTERNAL_KEY);
    return token ? withKey.set("Authorization", `Bearer ${token}`) : withKey;
  };

  const newProduct = (title = `Pagne wax ${randomBytes(3).toString("hex")}`) => ({
    title,
    description: "Pagne wax 100 % coton, 6 yards, motifs variés, cousu à Libreville.",
    brand: "Atelier Awa",
    categoryId,
    variants: [
      { name: "Rouge", attributes: { couleur: "Rouge" }, price: 15_000, stock: 5 },
      {
        name: "Bleu",
        attributes: { couleur: "Bleu" },
        price: 16_000,
        compareAtPrice: 18_000,
        stock: 2,
      },
    ],
  });
  const create = async (token = vendor.token, body: object = newProduct()) =>
    matches(
      VendorProductSchema,
      (await call("post", "/api/v1/vendors/products", token).send(body).expect(201)).body,
    );
  /**
   * Décision de modération sur la version lue par le modérateur (`submittedAt`, relu en base sauf si `seen` est donné),
   * avec le statut HTTP attendu.
   */
  const moderate = async (
    productId: string,
    decision: "approve" | "reject",
    status: number,
    reason?: string,
    seen?: string,
  ) => {
    const row = await prisma.product.findUnique({ where: { id: productId.toLowerCase() } });
    const submittedAt = seen ?? (row?.submittedAt ?? new Date(0)).toISOString();
    const res = await call(
      "post",
      `/api/v1/moderation/products/${productId}/${decision}`,
      moderator.token,
    ).send(reason === undefined ? { submittedAt } : { reason, submittedAt });
    expect(res.status).toBe(status);
    return res;
  };
  const publicStatus = async (slug: string) =>
    (await call("get", `/api/v1/products/${slug}`)).status;
  const available = async (variantId: string) =>
    matches(
      AvailabilityResponseSchema,
      (
        await call("post", "/api/v1/availability")
          .send({ lines: [{ variantId, quantity: 1 }] })
          .expect(200)
      ).body,
    ).ok;

  async function openSession(role?: "ADMIN" | "CATALOG"): Promise<Session> {
    const email = `produits.${randomUUID()}@exemple.ga`;
    const now = new Date();
    const account = Account.register({
      id: randomUUID(),
      firstName: "Awa",
      lastName: "Ndong",
      identifier: requireIdentifier(email),
      passwordHash: "$argon2id$v=19$m=19456,t=2,p=1$c2Vs$aGFjaGFnZQ",
      now,
    });
    account.markVerified(requireIdentifier(email), now);
    await new PrismaAccountRepository(prisma).save(account);
    if (role) await prisma.accountRole.create({ data: { accountId: account.id, role } });
    const opened = await app.get(SessionService).open(account);
    // Compte d'équipe : session confirmée par la double authentification (S6-T03)
    if (role) await confirmSecondFactor(prisma, account.id);
    return { token: opened.token, accountId: account.id };
  }

  /** Un compte avec une boutique validée (rôle vendeur accordé par la validation). */
  async function openVendor(): Promise<{ session: Session; shopId: string }> {
    const session = await openSession();
    const shop = matches(
      ShopSchema,
      (
        await call("post", "/api/v1/vendors/shop", session.token)
          .send({
            name: `Atelier ${randomBytes(4).toString("hex")}`,
            city: "Libreville",
            phone: "066 12 34 56",
            description: "Pagnes, robes et chemises cousus sur commande.",
          })
          .expect(201)
      ).body,
    );
    await call("post", `/api/v1/admin/shops/${shop.id}/approve`, admin.token).send({}).expect(200);
    return { session, shopId: shop.id };
  }

  beforeAll(async () => {
    const config = loadConfig({
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
      DATABASE_URL: testDatabaseUrl(),
      API_INTERNAL_KEY: INTERNAL_KEY,
    });
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.register(config)],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
    configureApp(app, config);
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.$executeRawUnsafe(
      'TRUNCATE "catalog"."product_variants", "catalog"."products", "catalog"."categories" CASCADE',
    );
    await importCatalog(prepareDemoCatalog(demoCatalog), {
      categories: new PrismaCategoryRepository(prisma),
      products: new PrismaProductRepository(prisma),
    });
    categoryId = (await prisma.category.findFirstOrThrow({ orderBy: { slug: "asc" } })).id;
  });

  beforeEach(async () => {
    admin = await openSession("ADMIN");
    moderator = await openSession("CATALOG");
    ({ session: vendor, shopId } = await openVendor());
  });

  afterAll(async () => {
    await app.close();
  });

  const suspend = (id: string) =>
    call("post", `/api/v1/admin/shops/${id}/suspend`, admin.token)
      .send({ reason: "Boutique fermée à la demande du vendeur" })
      .expect(200);
  const remove = (id: string, name: string, token = admin.token) =>
    call("post", `/api/v1/admin/shops/${id}/delete`, token).send({ name });
  const nameOf = async (id: string) =>
    (await prisma.shop.findUniqueOrThrow({ where: { id } })).name;
  /** Photo rangée avec l'offre, comme après un envoi par le vendeur (le contenu n'est pas lu ici). */
  async function addPhoto(productId: string): Promise<string> {
    const id = randomUUID();
    const webp = Buffer.concat([
      Buffer.from("RIFF"),
      Buffer.alloc(4),
      Buffer.from("WEBP"),
      Buffer.alloc(16),
    ]);
    await prisma.productImage.create({
      data: {
        id,
        productId,
        large: webp,
        small: webp,
        width: 10,
        height: 10,
        sha256: "a".repeat(64),
      },
    });
    await prisma.listing.update({
      where: { id: productId },
      data: { images: [`/images/v/${id}.webp`] },
    });
    return id;
  }

  it("suspendue, nom exact : boutique, produits, photos, dossier et abonnés effacés ; une ligne au journal", async () => {
    const name = await nameOf(shopId);
    const online = await create();
    await moderate(online.id, "approve", 200);
    const waiting = await create();
    const photo = await addPhoto(online.id);
    const fan = await openSession();
    const { slug } = await prisma.shop.findUniqueOrThrow({ where: { id: shopId } });
    await call("put", `/api/v1/shop-follows/${slug}`, fan.token).expect(200);

    await prisma.kycFile.create({
      data: {
        shopId,
        holderKind: "INDIVIDUAL",
        legalName: "Awa Ndong",
        idType: "CNI",
        idNumberBox: Buffer.alloc(40),
        idNumberEnd: "1234",
        payoutMethod: "AIRTEL",
        payoutAccountBox: Buffer.alloc(40),
        payoutAccountEnd: "5678",
        payoutHolder: "Awa Ndong",
        documents: { create: { id: randomUUID(), kind: "ID_FRONT", box: Buffer.alloc(64) } },
      },
    });

    await suspend(shopId);
    const res = await remove(shopId, `  ${name} `).expect(200);
    expect(matches(ShopDeletionSchema, res.body)).toEqual({
      id: shopId,
      name,
      products: 2,
      sharedListings: 0,
    });

    const where = { shopId };
    expect(
      await Promise.all([
        prisma.shop.count({ where: { id: shopId } }),
        prisma.product.count({ where: { id: { in: [online.id, waiting.id] } } }),
        prisma.listing.count({ where: { id: { in: [online.id, waiting.id] } } }),
        prisma.listingVariant.count({ where: { listingId: online.id } }),
        prisma.productImage.count({ where: { id: photo } }),
        prisma.seller.count({ where }),
        prisma.shopFollow.count({ where }),
        prisma.shopNews.count({ where }),
        prisma.vendorNotice.count({ where }),
        prisma.kycFile.count({ where }),
        prisma.kycDocument.count({ where }),
        prisma.shopImage.count({ where }),
      ]),
    ).toEqual(Array(12).fill(0));
    expect(await publicStatus(online.slug)).toBe(404);
    // Un panier qui contenait l'article le signale, sans erreur
    expect(await available(online.variants[0]!.id)).toBe(false);

    const [event] = await prisma.auditEvent.findMany({
      where: { action: "shop.deleted", targetId: shopId },
    });
    expect(event).toMatchObject({ actorId: admin.accountId });
    expect(event!.details).toMatchObject({ name, from: "suspended", products: 2 });

    // Une deuxième fois : introuvable ; le vendeur et son nom sont libres
    await remove(shopId, name).expect(404);
    await call("get", "/api/v1/vendors/shop", vendor.token).expect(404);
    await call("post", "/api/v1/vendors/shop", vendor.token)
      .send({
        name,
        city: "Libreville",
        phone: "066 12 34 56",
        description: "Pagnes, robes et chemises cousus sur commande.",
      })
      .expect(201);
  });

  it("refusé : boutique encore active, nom faux, rôle Catalogue, sa propre boutique, boutique Kemdia", async () => {
    const name = await nameOf(shopId);
    const active = await remove(shopId, name).expect(409);
    expect(codeOf(active.body)).toBe("STATUT_BOUTIQUE_INCOMPATIBLE");
    await suspend(shopId);
    const wrong = await remove(shopId, name.toUpperCase()).expect(422);
    expect(codeOf(wrong.body)).toBe("NOM_DE_CONFIRMATION_FAUX");
    await remove(shopId, name, moderator.token).expect(403);
    await remove(shopId, name, vendor.token).expect(403);
    await call("post", `/api/v1/admin/shops/${shopId}/delete`).send({ name }).expect(401);
    await remove(KEMDIA_SHOP_ID, "Kemdia").expect(409);
    // Administrateur ET propriétaire de la boutique
    await prisma.accountRole.create({ data: { accountId: vendor.accountId, role: "ADMIN" } });
    await confirmSecondFactor(prisma, vendor.accountId);
    const own = await remove(shopId, name, vendor.token).expect(403);
    expect(codeOf(own.body)).toBe("BOUTIQUE_SUR_SOI_INTERDITE");
    expect(await prisma.shop.count({ where: { id: shopId } })).toBe(1);
  });

  it("fiche vendue aussi par une autre boutique : elle reste en ligne avec sa photo ; la dernière boutique partie, tout part", async () => {
    const product = await create();
    await moderate(product.id, "approve", 200);
    const photo = await addPhoto(product.id);
    const other = await openVendor();
    await call("post", `/api/v1/vendors/listings/${product.listing.id}/offer`, other.session.token)
      .send({
        variants: [{ listingVariantId: product.listing.variants[0]!.id, price: 14_000, stock: 3 }],
      })
      .expect(201);
    const photoStatus = async () =>
      (await call("get", `/api/v1/product-images/${photo}/large`)).status;
    expect(await photoStatus()).toBe(200);

    await suspend(shopId);
    const res = await remove(shopId, await nameOf(shopId)).expect(200);
    expect(res.body).toMatchObject({ products: 1, sharedListings: 1 });
    const page = await call("get", `/api/v1/products/${product.slug}`).expect(200);
    expect(page.body).toMatchObject({ price: 14_000 });
    expect(await photoStatus()).toBe(200);
    // Le garde-photos : archivé, sans boutique ni stock, invisible de l'équipe
    const keeper = await prisma.product.findUniqueOrThrow({
      where: { id: product.id },
      include: { variants: true },
    });
    expect(keeper).toMatchObject({
      shopId: product.id,
      status: "ARCHIVED",
      variants: [{ stock: 0 }],
    });
    const detail = await call("get", `/api/v1/moderation/listings/${product.id}`, moderator.token);
    expect(detail.status).toBe(200);
    expect((detail.body as { offers: { id: string }[] }).offers.map((o) => o.id)).not.toContain(
      product.id,
    );
    expect(await available(product.variants[0]!.id)).toBe(false);

    await suspend(other.shopId);
    await remove(other.shopId, await nameOf(other.shopId)).expect(200);
    expect(await publicStatus(product.slug)).toBe(404);
    expect(await prisma.listing.count({ where: { id: product.id } })).toBe(0);
    expect(await prisma.productImage.count({ where: { id: photo } })).toBe(0);
  });

  it("fiches fusionnées après une fermeture : ni la fusion ni la fermeture suivante ne sont bloquées", async () => {
    // Deux fiches créées par deux boutiques, vendues aussi par une troisième et une quatrième
    const [first, second, third, fourth] = [
      { session: vendor, shopId },
      await openVendor(),
      await openVendor(),
      await openVendor(),
    ];
    const sell = (token: string, listing: VendorProduct["listing"]) =>
      call("post", `/api/v1/vendors/listings/${listing.id}/offer`, token)
        .send({ variants: [{ listingVariantId: listing.variants[0]!.id, price: 9_000, stock: 1 }] })
        .expect(201);
    const source = await create(first.session.token);
    const target = await create(second.session.token);
    for (const product of [source, target]) {
      await moderate(product.id, "approve", 200);
      await addPhoto(product.id);
    }
    await sell(third.session.token, source.listing);
    await sell(fourth.session.token, target.listing);

    const close = async (id: string) => {
      await suspend(id);
      await remove(id, await nameOf(id)).expect(200);
    };
    await close(first.shopId);
    await close(second.shopId);
    // Un garde-photos sur chaque fiche : la fusion passe, seules les vraies offres comptent
    const merged = await call(
      "post",
      `/api/v1/moderation/listings/${source.listing.id}/merge`,
      moderator.token,
    ).send({
      into: target.listing.id,
      variants: { [source.listing.variants[0]!.id]: target.listing.variants[0]!.id },
    });
    expect(merged.status).toBe(200);
    expect(merged.body).toMatchObject({ moved: 1 });

    await close(third.shopId);
    expect(await publicStatus(target.slug)).toBe(200);
    // Nouvel administrateur : 5 suppressions par minute et par compte
    admin = await openSession("ADMIN");
    await close(fourth.shopId);
    const ids = [source.id, target.id];
    expect(await prisma.listing.count({ where: { id: { in: ids } } })).toBe(0);
    expect(await prisma.product.count({ where: { listingId: { in: ids } } })).toBe(0);
    expect(await prisma.productImage.count({ where: { productId: { in: ids } } })).toBe(0);
  });

  it("deux suppressions en même temps : une seule réussit, sans erreur 500", async () => {
    const name = await nameOf(shopId);
    await moderate((await create()).id, "approve", 200);
    await suspend(shopId);
    const answers = await Promise.all([remove(shopId, name), remove(shopId, name)]);
    expect(answers.map((r) => r.status).sort()).toEqual([200, 404]);
  });
});
