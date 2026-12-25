/** Description OpenAPI des publicités (S9-T07, ADR-0070) ; les schémas viennent de @kemdia/contracts. */

const ref = (id: string) => ({ $ref: `#/components/schemas/${id}` });
const json = (id: string, description: string) => ({
  description,
  content: { "application/json": { schema: ref(id) } },
});
const problem = (description: string) => ({
  description,
  content: { "application/problem+json": { schema: ref("ProblemDetails") } },
});
const webp = {
  description: "L'image (WebP)",
  content: { "image/webp": { schema: { type: "string", format: "binary" } } },
};
const notModified = { description: "Image inchangée (If-None-Match)" };
const tooMany = problem("Trop de requêtes (voir l'en-tête Retry-After)");
const tags = ["Publicités"];
const security = [{ session: [] }];
const idParam = {
  name: "bannerId",
  in: "path",
  required: true,
  description: "Identifiant de la publicité",
  schema: { type: "string", format: "uuid" },
};
const sizeParam = {
  name: "size",
  in: "path",
  required: true,
  description: "large : 1 600 px au plus ; small : 800 px au plus",
  schema: { type: "string", enum: ["large", "small"] },
};
const notFound = problem("`PUBLICITE_INTROUVABLE`");
const staff = {
  "400": problem("Corps ou identifiant invalide"),
  "401": problem("`SESSION_INVALIDE` : jeton absent, inconnu, expiré ou fermé"),
  "403": problem(
    "`ACCES_REFUSE` (rôle Catalogue requis) ou `DEUX_FACTEURS_A_ACTIVER` / `DEUX_FACTEURS_REQUIS`",
  ),
  "429": tooMany,
};
const requestBody = {
  required: true,
  content: { "application/json": { schema: ref("BannerRequest") } },
};
const refused = problem("`PUBLICITE_INVALIDE` : texte, lien ou dates refusés");

export const marketingPaths = {
  "/api/v1/banners": {
    get: {
      tags,
      summary: "Publicités de l'accueil en ce moment",
      description: "Publiées et entre leurs dates (heure de Libreville), 5 au plus. Cache de 60 s.",
      operationId: "listBanners",
      responses: { "200": json("BannerList", "Publicités du moment"), "429": tooMany },
    },
  },
  "/api/v1/banners/{bannerId}/image/{size}": {
    get: {
      tags,
      summary: "Image d'une publicité en ligne",
      operationId: "getBannerImage",
      parameters: [idParam, sizeParam],
      responses: {
        "200": webp,
        "304": notModified,
        "400": problem("Identifiant ou taille invalide"),
        "404": problem("`PUBLICITE_INTROUVABLE` : inconnue, sans image ou pas en ligne"),
        "429": tooMany,
      },
    },
  },
  "/api/v1/admin/banners": {
    get: {
      tags,
      summary: "Toutes les publicités, brouillons compris",
      operationId: "listAdminBanners",
      security,
      responses: { "200": json("AdminBannerList", "Publicités"), ...staff },
    },
    post: {
      tags,
      summary: "Créer une publicité",
      description: "30 au plus. Journalisé (`banner.changed`), comme tous les changements.",
      operationId: "createBanner",
      security,
      requestBody,
      responses: {
        "201": json("AdminBanner", "Publicité créée"),
        ...staff,
        "409": problem("`TROP_DE_PUBLICITES`"),
        "422": refused,
      },
    },
  },
  "/api/v1/admin/banners/{bannerId}": {
    put: {
      tags,
      summary: "Modifier, publier ou retirer une publicité",
      operationId: "updateBanner",
      security,
      parameters: [idParam],
      requestBody,
      responses: {
        "200": json("AdminBanner", "Publicité à jour"),
        ...staff,
        "404": notFound,
        "422": refused,
      },
    },
    delete: {
      tags,
      summary: "Supprimer une publicité et son image",
      operationId: "deleteBanner",
      security,
      parameters: [idParam],
      responses: { "204": { description: "Supprimée" }, ...staff, "404": notFound },
    },
  },
  "/api/v1/admin/banners/{bannerId}/image": {
    post: {
      tags,
      summary: "Ajouter ou remplacer l'image",
      description:
        "Corps = le fichier (JPEG, PNG ou WebP, 5 Mo, 600 × 300 px au moins). Réencodé en WebP sans métadonnées. 10 par minute.",
      operationId: "setBannerImage",
      security,
      parameters: [idParam],
      requestBody: {
        required: true,
        content: Object.fromEntries(
          ["image/jpeg", "image/png", "image/webp"].map((type) => [
            type,
            { schema: { type: "string", format: "binary" } },
          ]),
        ),
      },
      responses: {
        "200": json("AdminBanner", "Publicité à jour"),
        ...staff,
        "404": notFound,
        "422": problem("`IMAGE_PUBLICITE_INVALIDE`"),
      },
    },
    delete: {
      tags,
      summary: "Retirer l'image",
      operationId: "removeBannerImage",
      security,
      parameters: [idParam],
      responses: { "200": json("AdminBanner", "Publicité à jour"), ...staff, "404": notFound },
    },
  },
  "/api/v1/admin/banners/{bannerId}/image/{size}": {
    get: {
      tags,
      summary: "Aperçu de l'image pour l'équipe",
      operationId: "getAdminBannerImage",
      security,
      parameters: [idParam, sizeParam],
      responses: { "200": webp, "304": notModified, ...staff, "404": notFound },
    },
  },
};
