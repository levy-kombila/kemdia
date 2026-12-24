import "reflect-metadata";
import { pathToFileURL } from "node:url";
import { DEMO_COUPON } from "@kemdia/contracts/constants";
import { demoCatalog, demoIds } from "@kemdia/contracts/demo";
import { loadConfig } from "../config/env.js";
import {
  importCatalog,
  prepareDemoCatalog,
} from "../modules/catalog/infrastructure/demo-catalog.js";
import { PrismaCategoryRepository } from "../modules/catalog/infrastructure/prisma-category.repository.js";
import { PrismaProductRepository } from "../modules/catalog/infrastructure/prisma-product.repository.js";
import { describeError } from "./demo-import.js";
import { runMigrations } from "./migrate.js";
import { PrismaService } from "./prisma.service.js";

/**
 * Préparation de la base avant chaque déploiement (S9-T05, ADR-0068) : `node dist/database/prepare-production.js`,
 * réglé comme « Pre-Deploy Command » du service API sur Render.
 *
 *   1. migrations de la base (même script que `migrate.js`) ;
 *   2. en production, refus si la base contient des données de démonstration (base de la démo branchée par erreur) ;
 *   3. les 112 catégories (rayons), SANS AUCUN produit de démonstration : sans elles, un vendeur ne pourrait pas ranger
 *      ses produits. Relançable : mêmes identifiants, écriture par « upsert ».
 *
 * L'API démarre ensuite normalement (`node dist/main.js`). Si une étape échoue, Render annule le déploiement et garde
 * l'ancienne version. Refusé hors préproduction et production : la démo a sa propre commande (`start-demo.js`).
 */
export interface PrepareSteps {
  migrate: () => Promise<number>;
  /** La base contient-elle un produit ou le code promo de démonstration ? */
  hasDemoData: () => Promise<boolean>;
  importCategories: () => Promise<number>;
}

export async function prepareProduction(
  env: NodeJS.ProcessEnv,
  steps: PrepareSteps,
  log: (message: string) => void = console.log,
  error: (message: string) => void = console.error,
): Promise<number> {
  if (env.APP_ENV !== "staging" && env.APP_ENV !== "production") {
    error("Préparation refusée : APP_ENV doit valoir « staging » ou « production ».");
    return 1;
  }
  if ((await steps.migrate()) !== 0) return 1;
  try {
    if (env.APP_ENV === "production" && (await steps.hasDemoData())) {
      error(
        "Préparation refusée : cette base contient les données de DÉMONSTRATION. " +
          "Vérifier DATABASE_URL : la production a besoin d'une base neuve (docs/guides/production-render.md).",
      );
      return 1;
    }
    log(
      `Rayons du catalogue à jour : ${await steps.importCategories()} catégories, aucun produit.`,
    );
    return 0;
  } catch (problem) {
    // Type et code seulement : le message d'origine peut contenir l'adresse de la base
    error(`Préparation de la base : ÉCHEC (${describeError(problem)}).`);
    return 1;
  }
}

/** Un seul produit fictif ou le code DEMO10 suffit : jamais présentés à de vrais clients. Lecture seule. */
export async function hasDemoData(env: NodeJS.ProcessEnv): Promise<boolean> {
  const prisma = new PrismaService(loadConfig(env));
  try {
    const ids = demoCatalog.products.map((p) => demoIds.product(p.slug));
    const [products, coupons] = await Promise.all([
      prisma.product.count({ where: { id: { in: ids } } }),
      prisma.coupon.count({ where: { code: DEMO_COUPON.code } }),
    ]);
    return products + coupons > 0;
  } finally {
    await prisma.$disconnect();
  }
}

/** Écrit les catégories seules dans la base ; renvoie leur nombre. */
export async function importCategories(env: NodeJS.ProcessEnv): Promise<number> {
  const prisma = new PrismaService(loadConfig(env));
  try {
    const { categories } = prepareDemoCatalog({ ...demoCatalog, products: [] });
    const result = await importCatalog(
      { categories, products: [] },
      {
        categories: new PrismaCategoryRepository(prisma),
        products: new PrismaProductRepository(prisma),
      },
    );
    return result.categories;
  } finally {
    await prisma.$disconnect();
  }
}

// Lancement direct, pas lors d'un import par les tests
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env;
  process.exitCode = await prepareProduction(env, {
    migrate: () => runMigrations({ env }),
    hasDemoData: () => hasDemoData(env),
    importCategories: () => importCategories(env),
  });
}
