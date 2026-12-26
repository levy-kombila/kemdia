-- S9-T17 (ADR-0080) : suivre une boutique, et e-mail hebdomadaire des nouveautés.
-- Client qui suit au moins une boutique : réglage des e-mails, jeton d'arrêt, dernier envoi.
CREATE TABLE "vendors"."followers" (
    "account_id" UUID NOT NULL,
    "emails" BOOLEAN NOT NULL DEFAULT true,
    "unsubscribe_token" UUID NOT NULL,
    -- Nouveautés déjà annoncées (ou vues sans rien de visible) jusqu'à cette date
    "news_until" TIMESTAMPTZ(3) NOT NULL,
    "last_email_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "followers_pkey" PRIMARY KEY ("account_id")
);
CREATE UNIQUE INDEX "followers_unsubscribe_token_key" ON "vendors"."followers" ("unsubscribe_token");
CREATE INDEX "followers_last_email_at_idx" ON "vendors"."followers" ("last_email_at");

CREATE TABLE "vendors"."shop_follows" (
    "account_id" UUID NOT NULL,
    "shop_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "shop_follows_pkey" PRIMARY KEY ("account_id", "shop_id"),
    CONSTRAINT "shop_follows_account_id_fkey" FOREIGN KEY ("account_id")
        REFERENCES "vendors"."followers" ("account_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "shop_follows_shop_id_idx" ON "vendors"."shop_follows" ("shop_id");

-- Première mise en ligne d'un produit : une seule fois par produit (un produit corrigé n'est pas une nouveauté).
-- Pas de clé étrangère : elle verrouillerait la boutique après le produit (voir ADR-0078).
CREATE TABLE "vendors"."shop_news" (
    "shop_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "published_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "shop_news_pkey" PRIMARY KEY ("product_id")
);
CREATE INDEX "shop_news_shop_id_published_at_idx" ON "vendors"."shop_news" ("shop_id", "published_at");

-- Produits déjà mis en ligne : connus, jamais annoncés comme nouveaux.
INSERT INTO "vendors"."shop_news" ("shop_id", "product_id", "published_at")
SELECT p."shop_id", p."id", LEAST(COALESCE(p."reviewed_at", p."created_at"), now())
FROM "catalog"."products" p
JOIN "catalog"."listings" l ON l."id" = p."listing_id"
-- Fiche en ligne : l'offre l'a déjà été ; un produit refusé et jamais montré sera bien une nouveauté
WHERE p."status" = 'PUBLISHED' OR l."status" = 'PUBLISHED';
