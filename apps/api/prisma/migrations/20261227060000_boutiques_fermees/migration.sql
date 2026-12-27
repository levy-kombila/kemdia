-- Départ d'un vendeur qui a eu des commandes (S9-T31, ADR-0096) : la boutique est effacée, cette ligne reste.
-- Les commandes se gardent dix ans et ne désignent la boutique que par son identifiant ; le journal d'audit, un an.
-- CreateTable
CREATE TABLE "vendors"."closed_shops" (
    "shop_id" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "city" VARCHAR(60) NOT NULL,
    "orders" INTEGER NOT NULL,
    "delivered_orders" INTEGER NOT NULL,
    "delivered_amount" BIGINT NOT NULL,
    "closed_by" UUID NOT NULL,
    "closed_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "closed_shops_pkey" PRIMARY KEY ("shop_id")
);

-- Règles que Prisma ne sait pas décrire (ajoutées à la main)
ALTER TABLE "vendors"."closed_shops"
    ADD CONSTRAINT "closed_shops_counts_check" CHECK (
        "orders" > 0 AND "delivered_orders" BETWEEN 0 AND "orders" AND "delivered_amount" >= 0
    );
