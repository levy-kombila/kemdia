-- S9-T12 (ADR-0075) : logo et photo de couverture des boutiques, validés par l'équipe avant d'être publics.
CREATE TYPE "vendors"."shop_image_kind" AS ENUM ('LOGO', 'COVER');

CREATE TABLE "vendors"."shop_images" (
    "shop_id" UUID NOT NULL,
    "kind" "vendors"."shop_image_kind" NOT NULL,
    -- true : validée, publique ; false : proposée (en attente, ou refusée si « reason » est rempli)
    "live" BOOLEAN NOT NULL,
    "image" BYTEA NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "reason" VARCHAR(300),
    "submitted_at" TIMESTAMPTZ(3) NOT NULL,
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(3),
    CONSTRAINT "shop_images_pkey" PRIMARY KEY ("shop_id", "kind", "live"),
    CONSTRAINT "shop_images_size_check" CHECK (octet_length("image") BETWEEN 1 AND 524288),
    CONSTRAINT "shop_images_sha256_check" CHECK ("sha256" ~ '^[0-9a-f]{64}$'),
    CONSTRAINT "shop_images_reason_check" CHECK (
        "reason" IS NULL OR (NOT "live" AND char_length("reason") BETWEEN 5 AND 300)
    ),
    -- Publique ou refusée : toujours décidée par quelqu'un ; en attente : pas encore
    CONSTRAINT "shop_images_review_check" CHECK (
        ("reviewed_by" IS NOT NULL) = ("live" OR "reason" IS NOT NULL)
        AND ("reviewed_at" IS NOT NULL) = ("reviewed_by" IS NOT NULL)
    ),
    CONSTRAINT "shop_images_shop_id_fkey" FOREIGN KEY ("shop_id")
        REFERENCES "vendors"."shops" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
-- File d'attente de l'équipe
CREATE INDEX "shop_images_live_submitted_at_idx" ON "vendors"."shop_images" ("live", "submitted_at");

-- Copie publique du catalogue : seulement les versions en ligne
ALTER TABLE "catalog"."sellers"
    ADD COLUMN "logo_version" VARCHAR(16),
    ADD COLUMN "cover_version" VARCHAR(16),
    ADD CONSTRAINT "sellers_image_versions_check" CHECK (
        "logo_version" ~ '^[0-9a-f]{16}$' AND "cover_version" ~ '^[0-9a-f]{16}$'
    );
