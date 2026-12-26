-- S9-T21 (ADR-0084) : point de repère et position GPS d'une boutique, donnés par le vendeur (facultatifs, publics).
-- Colonnes vides ajoutées : aucune ligne réécrite. Position : les deux nombres ou aucun, et toujours au Gabon.
ALTER TABLE "vendors"."shops"
    ADD COLUMN "landmark" VARCHAR(200),
    ADD COLUMN "latitude" DOUBLE PRECISION,
    ADD COLUMN "longitude" DOUBLE PRECISION,
    ADD CONSTRAINT "shops_landmark_check" CHECK (
        "landmark" IS NULL OR (char_length("landmark") BETWEEN 5 AND 200 AND "landmark" = btrim("landmark"))
    ),
    ADD CONSTRAINT "shops_position_check" CHECK (
        ("latitude" IS NULL) = ("longitude" IS NULL)
        AND ("latitude" IS NULL OR ("latitude" BETWEEN -4.2 AND 2.5 AND "longitude" BETWEEN 8.4 AND 14.7))
    );

-- Copie publique dans le catalogue
ALTER TABLE "catalog"."sellers"
    ADD COLUMN "landmark" VARCHAR(200),
    ADD COLUMN "latitude" DOUBLE PRECISION,
    ADD COLUMN "longitude" DOUBLE PRECISION,
    ADD CONSTRAINT "sellers_position_check" CHECK (("latitude" IS NULL) = ("longitude" IS NULL));
