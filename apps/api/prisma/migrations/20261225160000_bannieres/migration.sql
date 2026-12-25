-- S9-T07 (ADR-0070) : publicités de l'accueil gérées par l'équipe.
CREATE SCHEMA IF NOT EXISTS "marketing";

CREATE TYPE "marketing"."banner_theme" AS ENUM ('CHRISTMAS', 'NEW_YEAR', 'INDEPENDENCE', 'SALES', 'ANNOUNCEMENT');

CREATE TABLE "marketing"."banners" (
    "id" UUID NOT NULL,
    "title" VARCHAR(60) NOT NULL,
    "subtitle" VARCHAR(120),
    "button_label" VARCHAR(24),
    "link" VARCHAR(200),
    "theme" "marketing"."banner_theme" NOT NULL,
    "starts_on" DATE,
    "ends_on" DATE,
    "published" BOOLEAN NOT NULL,
    "image_version" VARCHAR(16),
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "banners_pkey" PRIMARY KEY ("id"),
    -- La base double les règles du domaine
    CONSTRAINT "banners_title_check" CHECK (char_length("title") BETWEEN 3 AND 60 AND "title" = btrim("title")),
    CONSTRAINT "banners_dates_check" CHECK ("starts_on" IS NULL OR "ends_on" IS NULL OR "starts_on" <= "ends_on"),
    -- Un chemin du site, jamais l'adresse d'un autre site
    CONSTRAINT "banners_link_check" CHECK (
        "link" IS NULL OR "link" ~ '^/([a-zA-Z0-9_-]+(/[a-zA-Z0-9_-]+)*/?)?([?#][^[:space:][:cntrl:]\\]*)?$'
    ),
    CONSTRAINT "banners_button_check" CHECK ("button_label" IS NULL OR "link" IS NOT NULL),
    CONSTRAINT "banners_image_version_check" CHECK ("image_version" ~ '^[0-9a-f]{16}$')
);

CREATE TABLE "marketing"."banner_images" (
    "banner_id" UUID NOT NULL,
    "large" BYTEA NOT NULL,
    "small" BYTEA NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    CONSTRAINT "banner_images_pkey" PRIMARY KEY ("banner_id"),
    CONSTRAINT "banner_images_size_check" CHECK (
        octet_length("large") <= 1048576 AND octet_length("small") <= 1048576
    ),
    CONSTRAINT "banner_images_banner_id_fkey" FOREIGN KEY ("banner_id")
        REFERENCES "marketing"."banners" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
