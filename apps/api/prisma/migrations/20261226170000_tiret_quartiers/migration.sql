-- Quartiers : tiret simple au lieu du tiret cadratin (S9-T24, ADR-0086). Mêmes noms que packages/contracts/src/delivery.ts.
-- Les commandes ne changent pas : elles gardent l'adresse telle qu'elle a été écrite.
UPDATE "vendors"."shops" SET "neighborhood" = replace("neighborhood", U&' \2014 ', ' - ')
WHERE "neighborhood" LIKE U&'% \2014 %';
UPDATE "catalog"."sellers" SET "neighborhood" = replace("neighborhood", U&' \2014 ', ' - ')
WHERE "neighborhood" LIKE U&'% \2014 %';
