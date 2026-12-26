-- S9-T15 (ADR-0078) : avis à envoyer aux vendeurs par e-mail, écrits avec la décision ; effacés une fois envoyés.
CREATE TYPE "vendors"."vendor_notice_kind" AS ENUM (
    'SHOP_REQUESTED', 'SHOP_APPROVED', 'SHOP_REOPENED', 'SHOP_REJECTED', 'SHOP_SUSPENDED',
    'PRODUCT_APPROVED', 'PRODUCT_REJECTED', 'OFFER_WITHDRAWN', 'CORRECTION_CLOSED',
    'KYC_APPROVED', 'KYC_REJECTED',
    'IMAGE_APPROVED', 'IMAGE_REJECTED'
);

-- Pas de clé étrangère vers « shops » : elle verrouillerait la boutique APRÈS le produit, dans l'ordre inverse d'une
-- suspension (interblocage, relecture). L'effacement du compte et l'envoi suppriment les lignes.
CREATE TABLE "vendors"."vendor_notices" (
    "shop_id" UUID NOT NULL,
    -- Sujet (« shop », « product:<id> »…) : une nouvelle décision sur le même sujet remplace l'avis pas encore envoyé
    "topic" VARCHAR(80) NOT NULL,
    -- Change à chaque remplacement : un avis remplacé pendant un envoi n'est pas effacé avec l'ancien
    "id" UUID NOT NULL,
    "kind" "vendors"."vendor_notice_kind" NOT NULL,
    "subject" VARCHAR(120),
    "reason" VARCHAR(300),
    "attempts" SMALLINT NOT NULL DEFAULT 0,
    "next_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "vendor_notices_pkey" PRIMARY KEY ("shop_id", "topic"),
    CONSTRAINT "vendor_notices_attempts_check" CHECK ("attempts" BETWEEN 0 AND 5)
);
CREATE UNIQUE INDEX "vendor_notices_id_key" ON "vendors"."vendor_notices" ("id");
CREATE INDEX "vendor_notices_next_at_idx" ON "vendors"."vendor_notices" ("next_at");

-- Un client dont la demande de boutique a été refusée peut supprimer son compte : son téléphone est effacé de la
-- boutique refusée (la règle d'origine l'interdisait, et la suppression du compte échouait).
ALTER TABLE "vendors"."shops" DROP CONSTRAINT "shops_kind_check";
ALTER TABLE "vendors"."shops"
    ADD CONSTRAINT "shops_kind_check" CHECK (
        ("kind" = 'KEMDIA' AND "owner_account_id" IS NULL AND "contact_phone" IS NULL AND "status" = 'ACTIVE'
            AND "reviewed_by" IS NULL)
        OR ("kind" = 'PARTNER' AND "owner_account_id" IS NOT NULL
            AND ("contact_phone" IS NOT NULL OR "status" = 'REJECTED'))
    );
