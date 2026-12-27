import { STRONG_DISCOUNT_PERCENT } from "@kemdia/contracts/constants";

/** Description OpenAPI des boutiques (S6-T01) ; les schémas viennent de @kemdia/contracts. */

const ref = (id: string) => ({ $ref: `#/components/schemas/${id}` });
const json = (id: string, description: string) => ({
  description,
  content: { "application/json": { schema: ref(id) } },
});
const problem = (description: string) => ({
  description,
  content: { "application/problem+json": { schema: ref("ProblemDetails") } },
});
const bearer = [{ session: [] }];
const shopIdParam = {
  name: "shopId",
  in: "path",
  required: true,
  description: "Identifiant de la boutique",
  schema: { type: "string", format: "uuid" },
};

const sessionErrors = {
  "401": problem("`SESSION_INVALIDE` : jeton absent, inconnu, expiré ou fermé"),
};
const adminErrors = {
  ...sessionErrors,
  "403": problem(
    "`ACCES_REFUSE` (rôle catalogue ou administrateur requis), `DEUX_FACTEURS_A_ACTIVER` / `DEUX_FACTEURS_REQUIS` (double authentification à activer, ou à confirmer depuis 15 minutes) ou `BOUTIQUE_SUR_SOI_INTERDITE` (sa propre boutique)",
  ),
  "429": problem("Plus de 30 requêtes par minute, par adresse ou par compte (`TROP_DE_REQUETES`)"),
};
const decisionErrors = {
  ...adminErrors,
  "404": problem("`BOUTIQUE_INTROUVABLE`"),
  "409": problem(
    "`STATUT_BOUTIQUE_INCOMPATIBLE` (pas dans l'état prévu, ou boutique Kemdia), `PROPRIETAIRE_INACTIF` (compte du vendeur fermé) ou `BOUTIQUE_OCCUPEE` (réessayer)",
  ),
};

const OWNER_RULES = [
  "Compte connecté. **Une boutique par compte** ; elle attend la décision de l'équipe Kemdia avant toute vente.",
  "Nom unique (casse, accents et ponctuation ignorés), en lettres latines, chiffres et ponctuation simple, sans « Kemdia ». Mobile de contact gabonais.",
  "Après un **refus**, une nouvelle demande remplace l'ancienne et repart en attente.",
].join("\n\n");
const ADMIN_RULES = [
  "Réservé au rôle **catalogue** et aux **administrateurs**, avec une session **confirmée par la double authentification** il y a moins de 15 minutes. Chaque décision est inscrite au journal d'audit.",
  "Valider (en attente ou suspendue → active) accorde le rôle **vendeur** ; suspendre (active → suspendue) le retire ; refuser (en attente → refusée) ne change aucun rôle. Boutique, rôle et journal changent ensemble ou pas du tout. Personne ne décide pour sa propre boutique ; la boutique Kemdia n'est jamais concernée.",
].join("\n\n");

const decision = (summary: string, operationId: string, withReason: boolean) => ({
  post: {
    tags: ["Boutiques"],
    summary,
    description: ADMIN_RULES,
    operationId,
    security: bearer,
    parameters: [shopIdParam],
    ...(withReason
      ? {
          requestBody: {
            required: true,
            content: { "application/json": { schema: ref("ShopDecisionReason") } },
          },
        }
      : {}),
    responses: {
      "200": json("AdminShop", "La boutique après la décision"),
      "400": problem(withReason ? "Corps ou identifiant invalide" : "Identifiant invalide"),
      ...decisionErrors,
      ...(withReason
        ? { "422": problem("`BOUTIQUE_INVALIDE` : motif trop court ou trop long") }
        : {}),
    },
  },
});

export const vendorsPaths = {
  "/api/v1/vendors/shop": {
    post: {
      tags: ["Boutiques"],
      summary: "Demander à ouvrir sa boutique",
      description: OWNER_RULES,
      operationId: "applyForShop",
      security: bearer,
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("ShopApplicationRequest") } },
      },
      responses: {
        "201": json("Shop", "La demande enregistrée (statut « pending »)"),
        "400": problem("Corps invalide"),
        ...sessionErrors,
        "409": problem(
          "`BOUTIQUE_EXISTE` (déjà une boutique en attente, active ou suspendue), `NOM_BOUTIQUE_PRIS` ou `BOUTIQUE_OCCUPEE` (réessayer)",
        ),
        "422": problem("`BOUTIQUE_INVALIDE` : champ mal rempli (détail dans le message)"),
        "429": problem("Plus de 5 demandes par minute pour ce compte (`TROP_DE_REQUETES`)"),
      },
    },
    get: {
      tags: ["Boutiques"],
      summary: "Ma boutique et la décision de l'administration",
      description: OWNER_RULES,
      operationId: "getMyShop",
      security: bearer,
      responses: {
        "200": json(
          "Shop",
          "La boutique du compte (motif affiché en cas de refus ou de suspension)",
        ),
        ...sessionErrors,
        "404": problem("`BOUTIQUE_INTROUVABLE` : aucune demande pour ce compte"),
      },
    },
    patch: {
      tags: ["Boutiques"],
      summary: "« Ma boutique » : ville, quartier et description (S7.5-T07)",
      description:
        "Le vendeur change lui-même ville et quartier (listes de la livraison) et description, sans nouvel examen ; jamais le nom. Boutique validée : sa page publique change aussitôt. Tracé au journal (`shop.profile_updated`).",
      operationId: "updateMyShop",
      security: bearer,
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("ShopProfileRequest") } },
      },
      responses: {
        "200": json("Shop", "La boutique à jour"),
        "400": problem("Corps invalide"),
        ...sessionErrors,
        "404": problem("`BOUTIQUE_INTROUVABLE` : aucune boutique pour ce compte"),
        "409": problem("`STATUT_BOUTIQUE_INCOMPATIBLE` : boutique refusée (refaire une demande)"),
        "422": problem(
          "`BOUTIQUE_INVALIDE` : ville ou quartier hors liste, description trop courte ou trop longue",
        ),
        "429": problem("Plus de 10 modifications par minute pour ce compte (`TROP_DE_REQUETES`)"),
      },
    },
  },
  "/api/v1/admin/shops": {
    get: {
      tags: ["Boutiques"],
      summary: "Boutiques, de la demande la plus ancienne à la plus récente",
      description: `${ADMIN_RULES}\n\nPage suivante : repasser \`nextCursor\` dans \`after\`.`,
      operationId: "listShops",
      security: bearer,
      parameters: [
        {
          name: "status",
          in: "query",
          description: "Seulement les boutiques dans cet état (ex. `pending` : la file à examiner)",
          schema: { type: "string", enum: ["pending", "active", "rejected", "suspended"] },
        },
        {
          name: "limit",
          in: "query",
          description: "Boutiques par page (50 par défaut, 100 au plus)",
          schema: { type: "integer", minimum: 1, maximum: 100, default: 50 },
        },
        {
          name: "after",
          in: "query",
          description: "`nextCursor` de la page précédente",
          schema: { type: "string" },
        },
      ],
      responses: {
        "200": json("AdminShopPage", "Une page de boutiques"),
        "400": problem("Paramètre invalide"),
        ...adminErrors,
      },
    },
  },
  "/api/v1/admin/shops/{shopId}": {
    get: {
      tags: ["Boutiques"],
      summary: "Une boutique",
      description: ADMIN_RULES,
      operationId: "getShop",
      security: bearer,
      parameters: [shopIdParam],
      responses: {
        "200": json("AdminShop", "La boutique"),
        "400": problem("Identifiant invalide"),
        ...adminErrors,
        "404": problem("`BOUTIQUE_INTROUVABLE`"),
      },
    },
  },
  "/api/v1/admin/shops/{shopId}/approve": decision(
    "Valider ou réactiver une boutique (rôle vendeur accordé)",
    "approveShop",
    false,
  ),
  "/api/v1/admin/shops/{shopId}/reject": decision(
    "Refuser une demande de boutique (motif montré au demandeur)",
    "rejectShop",
    true,
  ),
  "/api/v1/admin/shops/{shopId}/suspend": decision(
    "Suspendre une boutique (rôle vendeur retiré)",
    "suspendShop",
    true,
  ),
  "/api/v1/admin/shops/{shopId}/closure": {
    get: {
      tags: ["Boutiques"],
      summary: "Commandes d'une boutique, avant de la supprimer",
      description: `**Administrateur** seulement. ${ADMIN_RULES}\n\nCe qui reste à terminer, et le montant vendu à régler au vendeur (S9-T31).`,
      operationId: "getShopClosure",
      security: bearer,
      parameters: [shopIdParam],
      responses: {
        "200": json("ShopClosurePreview", "Ses commandes en chiffres"),
        "400": problem("Identifiant invalide"),
        ...adminErrors,
        "404": problem("`BOUTIQUE_INTROUVABLE`"),
      },
    },
  },
  "/api/v1/admin/shops/{shopId}/delete": {
    post: {
      tags: ["Boutiques"],
      summary: "Supprimer définitivement une boutique suspendue ou refusée",
      description: `**Administrateur** seulement. ${ADMIN_RULES}\n\nIrréversible : boutique, dossier de vérification, offres, photos et abonnés effacés (S9-T20). Une fiche vendue aussi par une autre boutique reste en ligne avec ses photos.\n\nBoutique qui a eu des commandes (S9-T31) : elles doivent être terminées et encaissées, la dernière livraison dater de plus de 30 jours, et \`settled\` confirmer que le vendeur a été payé. Les commandes restent, avec le nom et la ville de la boutique. 5 par minute.`,
      operationId: "deleteShop",
      security: bearer,
      parameters: [shopIdParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("ShopDeletionRequest") } },
      },
      responses: {
        "200": json("ShopDeletion", "Ce qui a été supprimé"),
        "400": problem("Corps ou identifiant invalide"),
        ...decisionErrors,
        "409": problem(
          "`STATUT_BOUTIQUE_INCOMPATIBLE` (à suspendre d'abord, ou boutique Kemdia), `BOUTIQUE_A_GARDER` (une commande n'est pas terminée ou encaissée), `LIVRAISON_RECENTE`, `VERSEMENT_A_CONFIRMER` ou `BOUTIQUE_OCCUPEE`",
        ),
        "422": problem("`NOM_DE_CONFIRMATION_FAUX` : le nom retapé n'est pas celui de la boutique"),
      },
    },
  },
};

const shopImageKindParam = {
  name: "kind",
  in: "path",
  required: true,
  description: "logo (400 × 400, entier sur fond blanc) ou cover (1 600 × 400, recadrée au centre)",
  schema: { type: "string", enum: ["logo", "cover"] },
};
const shopImageFile = {
  description: "L'image (WebP)",
  content: { "image/webp": { schema: { type: "string", format: "binary" } } },
};
const notModifiedImage = { description: "Image inchangée (If-None-Match)" };
const noShopImage = problem("`IMAGE_BOUTIQUE_INTROUVABLE` (ou `BOUTIQUE_INTROUVABLE`)");

/** Logo et couverture des boutiques (S9-T12, ADR-0075). */
export const shopImagePaths = {
  "/api/v1/vendors/shop/images": {
    get: {
      tags: ["Boutiques"],
      summary: "Logo et couverture de sa boutique",
      operationId: "getMyShopImages",
      security: bearer,
      responses: {
        "200": json("ShopImages", "Images publiques et proposées"),
        ...sessionErrors,
        "404": problem("`BOUTIQUE_INTROUVABLE`"),
      },
    },
  },
  "/api/v1/vendors/shop/images/{kind}": {
    post: {
      tags: ["Boutiques"],
      summary: "Proposer un logo ou une couverture",
      description:
        "Corps = le fichier (5 Mo au plus). Réencodé en WebP sans métadonnées. Boutique active seulement. **Publique après l'accord de l'équipe** ; l'ancienne image reste en ligne en attendant. Journalisé (`shop.image_changed`).",
      operationId: "proposeShopImage",
      security: bearer,
      parameters: [shopImageKindParam],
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
        "200": json("ShopImages", "Image reçue, à examiner"),
        ...sessionErrors,
        "403": problem("`BOUTIQUE_INACTIVE`"),
        "404": problem("`BOUTIQUE_INTROUVABLE`"),
        "413": problem("`IMAGE_TROP_GRANDE`"),
        "415": problem("`FORMAT_IMAGE_INVALIDE`"),
        "422": problem("`IMAGE_TROP_PETITE` : logo 200 × 200, couverture 800 × 200 au moins"),
        "429": problem(
          "Plus de 10 envois par minute, ou trop d'images en même temps sur toute l'API (`TROP_DE_REQUETES`)",
        ),
      },
    },
    delete: {
      tags: ["Boutiques"],
      summary: "Retirer le logo ou la couverture",
      description: "Retire l'image publique et l'image proposée.",
      operationId: "removeShopImage",
      security: bearer,
      parameters: [shopImageKindParam],
      responses: {
        "200": json("ShopImages", "Image retirée"),
        ...sessionErrors,
        "404": noShopImage,
        "429": problem("Plus de 10 demandes par minute"),
      },
    },
  },
  "/api/v1/vendors/shop/images/{kind}/{slot}": {
    get: {
      tags: ["Boutiques"],
      summary: "Voir son image, publique ou proposée",
      operationId: "getMyShopImage",
      security: bearer,
      parameters: [
        shopImageKindParam,
        {
          name: "slot",
          in: "path",
          required: true,
          description: "live : publique ; draft : proposée",
          schema: { type: "string", enum: ["live", "draft"] },
        },
      ],
      responses: {
        "200": shopImageFile,
        "304": notModifiedImage,
        ...sessionErrors,
        "404": noShopImage,
      },
    },
  },
  "/api/v1/admin/shop-images": {
    get: {
      tags: ["Boutiques"],
      summary: "Logos et couvertures à examiner",
      description: "50 au plus, la plus ancienne d'abord ; boutiques actives seulement.",
      operationId: "listPendingShopImages",
      security: bearer,
      responses: { "200": json("PendingShopImageList", "Images en attente"), ...adminErrors },
    },
  },
  "/api/v1/admin/shop-images/{shopId}/{kind}": {
    get: {
      tags: ["Boutiques"],
      summary: "Voir une image proposée",
      operationId: "getPendingShopImage",
      security: bearer,
      parameters: [shopIdParam, shopImageKindParam],
      responses: {
        "200": shopImageFile,
        "304": notModifiedImage,
        ...adminErrors,
        "404": noShopImage,
      },
    },
  },
  "/api/v1/admin/shop-images/{shopId}/{kind}/decision": {
    post: {
      tags: ["Boutiques"],
      summary: "Valider ou refuser une image",
      description:
        "Porte sur la **version vue** : une image changée entre-temps répond 409. Un refus a un motif, montré au vendeur.",
      operationId: "decideShopImage",
      security: bearer,
      parameters: [shopIdParam, shopImageKindParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("ShopImageDecision") } },
      },
      responses: {
        "200": json("PendingShopImageList", "Images encore en attente"),
        "400": problem("Corps mal formé"),
        ...adminErrors,
        "404": noShopImage,
        "409": problem("`IMAGE_BOUTIQUE_MODIFIEE` : changée ou déjà examinée"),
        "422": problem("`BOUTIQUE_INVALIDE` : motif de 5 à 300 caractères"),
      },
    },
  },
  "/api/v1/shop-images/{slug}/{kind}": {
    get: {
      tags: ["Boutiques"],
      summary: "Logo ou couverture publics",
      description:
        "Seulement une image validée d'une boutique active ; sinon 404, sans dire pourquoi.",
      operationId: "getShopImage",
      parameters: [
        {
          name: "slug",
          in: "path",
          required: true,
          description: "Adresse de la boutique",
          schema: { type: "string" },
        },
        shopImageKindParam,
      ],
      responses: {
        "200": shopImageFile,
        "304": notModifiedImage,
        "404": noShopImage,
        "429": problem("Trop de requêtes"),
      },
    },
  },
};

// --- Produits des vendeurs et modération (S6-T02) ---

const productIdParam = {
  name: "productId",
  in: "path",
  required: true,
  description: "Identifiant du produit",
  schema: { type: "string", format: "uuid" },
};
const variantIdParam = {
  name: "variantId",
  in: "path",
  required: true,
  description: "Identifiant de la variante",
  schema: { type: "string", format: "uuid" },
};
const pageParams = (statuses: string[], description: string) => [
  {
    name: "status",
    in: "query",
    description,
    schema: { type: "string", enum: statuses },
  },
  {
    name: "limit",
    in: "query",
    description: "Produits par page (50 par défaut, 100 au plus)",
    schema: { type: "integer", minimum: 1, maximum: 100, default: 50 },
  },
  {
    name: "after",
    in: "query",
    description: "`nextCursor` de la page précédente",
    schema: { type: "string" },
  },
];

const VENDOR_RULES = [
  "Rôle **vendeur** ET boutique **active** (vérifiée dans la transaction : une suspension attend la fin de l'écriture). Un produit d'une autre boutique est introuvable.",
  "Un produit créé, ou dont le titre, la description, la marque ou la catégorie change, part **en modération** et reste **invisible des clients** jusqu'à sa validation (BR-003) ; 50 produits en attente au plus par boutique. Le prix, le prix barré, le stock et l'activation d'une variante changent sans nouvelle modération, mais sont inscrits au journal d'audit.",
  "Fiche commune (S7.5-T02, ADR-0049) : le titre, la description, la marque, la catégorie et les photos sont ceux de la **fiche**. Le vendeur ne les modifie que sur une fiche qu'il a créée et qui n'est **pas encore en ligne** (`listing.editable`) ; ensuite, seule l'équipe la corrige (`FICHE_PUBLIEE`, 409). Sur une fiche en ligne, une offre archivée revient en ligne tout de suite ; une offre retirée par l'équipe repasse par la modération.",
].join("\n\n");
const vendorErrors = {
  ...sessionErrors,
  "403": problem(
    "`ACCES_REFUSE` (rôle vendeur requis) ou `BOUTIQUE_INACTIVE` (aucune boutique active pour ce compte)",
  ),
  "429": problem("Trop de requêtes pour ce compte (`TROP_DE_REQUETES`)"),
};
const vendorProduct = (description: string) => json("VendorProduct", description);

const MODERATION_RULES = [
  "Réservé au rôle **catalogue** et aux **administrateurs**, avec une session **confirmée par la double authentification** il y a moins de 15 minutes. Chaque décision est inscrite au journal d'audit.",
  "Seulement un produit **en attente**, et seulement **la version lue** : la décision porte le `submittedAt` lu ; si le vendeur a renvoyé le produit depuis, elle est refusée (`PRODUIT_MODIFIE`). Personne ne modère un produit de sa propre boutique. Un produit validé n'est visible que si sa boutique n'est pas suspendue.",
].join("\n\n");
const moderationErrors = {
  ...sessionErrors,
  "403": problem(
    "`ACCES_REFUSE` (rôle catalogue requis), `DEUX_FACTEURS_A_ACTIVER` / `DEUX_FACTEURS_REQUIS` (double authentification à activer, ou à confirmer depuis 15 minutes) ou `PRODUIT_SUR_SOI_INTERDIT`",
  ),
  "429": problem("Plus de 30 requêtes par minute, par adresse ou par compte (`TROP_DE_REQUETES`)"),
};

const listingIdParam = {
  name: "listingId",
  in: "path",
  required: true,
  description: "Identifiant de la fiche commune",
  schema: { type: "string", format: "uuid" },
};
const LISTING_RULES = [
  MODERATION_RULES.split("\n\n")[0],
  "Fiches communes (S7.5-T02, ADR-0049) : une correction est recopiée sur **toutes** les offres de la fiche. Personne n'agit sur une fiche créée par sa propre boutique ni sur sa propre offre (`PRODUIT_SUR_SOI_INTERDIT`).",
].join("\n\n");
const adminListing = (description: string) => json("AdminListing", description);

export const vendorProductPaths = {
  "/api/v1/vendors/dashboard": {
    get: {
      tags: ["Boutiques"],
      summary: "Chiffres de ma boutique (S9-T03)",
      description:
        "Rôle **vendeur** et boutique **active**. Ventes : commandes acceptées par la boutique et non annulées, au montant de ses articles, par jour de Libreville. Aucune donnée de client.",
      operationId: "getVendorDashboard",
      security: bearer,
      responses: {
        "200": json("VendorDashboard", "Commandes à traiter, ventes, produits, abonnés"),
        ...vendorErrors,
      },
    },
  },
  "/api/v1/vendors/products": {
    post: {
      tags: ["Produits des vendeurs"],
      summary: "Créer un produit (envoyé en modération)",
      description: VENDOR_RULES,
      operationId: "createVendorProduct",
      security: bearer,
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("VendorProductCreateRequest") } },
      },
      responses: {
        "201": vendorProduct("Le produit créé (statut « pending »)"),
        "400": problem("Corps invalide"),
        ...vendorErrors,
        "409": problem(
          "`TROP_DE_PRODUITS_EN_ATTENTE` (50 produits de la boutique attendent déjà) ou `BOUTIQUE_OCCUPEE`",
        ),
        "422": problem(
          "`PRODUIT_INVALIDE` (champ mal rempli, détail dans le message) ou `CATEGORIE_INCONNUE`",
        ),
      },
    },
    get: {
      tags: ["Produits des vendeurs"],
      summary: "Produits de ma boutique, du plus récent au plus ancien",
      description: VENDOR_RULES,
      operationId: "listVendorProducts",
      security: bearer,
      parameters: [
        ...pageParams(
          ["draft", "pending", "published", "rejected", "archived"],
          "Seulement les produits dans cet état",
        ),
        {
          name: "stock",
          in: "query",
          description:
            "`low` : seulement les produits en ligne dont une variante en vente a 3 articles ou moins",
          schema: { type: "string", enum: ["low"] },
        },
      ],
      responses: {
        "200": json("VendorProductPage", "Une page de produits"),
        "400": problem("Paramètre invalide"),
        ...vendorErrors,
      },
    },
  },
  "/api/v1/vendors/products/{productId}": {
    get: {
      tags: ["Produits des vendeurs"],
      summary: "Un produit de ma boutique",
      description: VENDOR_RULES,
      operationId: "getVendorProduct",
      security: bearer,
      parameters: [productIdParam],
      responses: {
        "200": vendorProduct("Le produit (motif affiché en cas de refus)"),
        "400": problem("Identifiant invalide"),
        ...vendorErrors,
        "404": problem("`PRODUIT_INTROUVABLE`"),
      },
    },
    put: {
      tags: ["Produits des vendeurs"],
      summary: "Modifier le contenu (repasse en modération)",
      description: VENDOR_RULES,
      operationId: "updateVendorProductContent",
      security: bearer,
      parameters: [productIdParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("VendorProductContentRequest") } },
      },
      responses: {
        "200": vendorProduct("Le produit, en attente de modération"),
        "400": problem("Corps ou identifiant invalide"),
        ...vendorErrors,
        "404": problem("`PRODUIT_INTROUVABLE`"),
        "409": problem(
          "`STATUT_PRODUIT_INCOMPATIBLE` (produit archivé), `TROP_DE_PRODUITS_EN_ATTENTE` ou `BOUTIQUE_OCCUPEE`",
        ),
        "422": problem("`PRODUIT_INVALIDE` ou `CATEGORIE_INCONNUE`"),
      },
    },
  },
  "/api/v1/vendors/products/{productId}/variants/{variantId}": {
    patch: {
      tags: ["Produits des vendeurs"],
      summary: "Prix, stock ou activation d'une variante (sans modération)",
      description: `${VENDOR_RULES}\n\nLe **stock** est la quantité disponible, hors commandes en cours. Pour le changer, renvoyer aussi \`previousStock\` (la valeur lue) : si une commande l'a modifié entre-temps, la requête est refusée (\`STOCK_MODIFIE\`) au lieu d'écraser la réservation.`,
      operationId: "updateVendorVariant",
      security: bearer,
      parameters: [productIdParam, variantIdParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("VendorVariantUpdateRequest") } },
      },
      responses: {
        "200": vendorProduct("Le produit après la modification"),
        "400": problem("Corps ou identifiant invalide"),
        ...vendorErrors,
        "404": problem("`PRODUIT_INTROUVABLE` ou `VARIANTE_INTROUVABLE`"),
        "409": problem(
          "`STOCK_MODIFIE` (relire le stock), `STATUT_PRODUIT_INCOMPATIBLE` (dernière variante active) ou `BOUTIQUE_OCCUPEE`",
        ),
        "422": problem("`PRODUIT_INVALIDE` (prix barré inférieur au prix…)"),
      },
    },
  },
  "/api/v1/vendors/products/{productId}/archive": {
    post: {
      tags: ["Produits des vendeurs"],
      summary: "Retirer de la vente (archiver)",
      description: `${VENDOR_RULES}\n\nUn produit n'est jamais supprimé : il peut figurer dans des commandes (BR-002).`,
      operationId: "archiveVendorProduct",
      security: bearer,
      parameters: [productIdParam],
      responses: {
        "200": vendorProduct("Le produit archivé"),
        "400": problem("Identifiant invalide"),
        ...vendorErrors,
        "404": problem("`PRODUIT_INTROUVABLE`"),
        "409": problem("`STATUT_PRODUIT_INCOMPATIBLE` (déjà archivé) ou `BOUTIQUE_OCCUPEE`"),
      },
    },
  },
  "/api/v1/vendors/products/{productId}/restore": {
    post: {
      tags: ["Produits des vendeurs"],
      summary: "Remettre en vente (repasse en modération)",
      description: VENDOR_RULES,
      operationId: "restoreVendorProduct",
      security: bearer,
      parameters: [productIdParam],
      responses: {
        "200": vendorProduct("Le produit, en attente de modération"),
        "400": problem("Identifiant invalide"),
        ...vendorErrors,
        "404": problem("`PRODUIT_INTROUVABLE`"),
        "409": problem(
          "`STATUT_PRODUIT_INCOMPATIBLE` (pas archivé), `TROP_DE_PRODUITS_EN_ATTENTE` ou `BOUTIQUE_OCCUPEE`",
        ),
      },
    },
  },
  "/api/v1/vendors/products/{productId}/variants": {
    post: {
      tags: ["Produits des vendeurs"],
      summary: "Ajouter à son offre une déclinaison de la fiche (sans modération)",
      description: `${VENDOR_RULES}\n\nS7.5-T02 : la déclinaison doit exister sur la fiche (sinon l'équipe l'ajoute) ; son nom et ses caractéristiques sont ceux de la fiche. Inscrit au journal d'audit.`,
      operationId: "addOfferVariant",
      security: bearer,
      parameters: [productIdParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("OfferLine") } },
      },
      responses: {
        "201": vendorProduct("L'offre avec sa nouvelle variante"),
        "400": problem("Corps invalide"),
        ...vendorErrors,
        "404": problem("`PRODUIT_INTROUVABLE`"),
        "409": problem("`STATUT_PRODUIT_INCOMPATIBLE` (offre archivée) ou `BOUTIQUE_OCCUPEE`"),
        "422": problem(
          "`DECLINAISON_INTROUVABLE` (pas sur cette fiche) ou `PRODUIT_INVALIDE` (déjà proposée, prix…)",
        ),
      },
    },
  },
  "/api/v1/vendors/listings": {
    get: {
      tags: ["Produits des vendeurs"],
      summary: "Chercher une fiche en ligne (vendre un produit existant)",
      description: `${VENDOR_RULES}\n\nS7.5-T02 : avant de créer un produit, le vendeur cherche s'il existe déjà ; \`myOfferId\` indique s'il le vend déjà. Les fiches les plus vendues d'abord.`,
      operationId: "searchVendorListings",
      security: bearer,
      parameters: [
        {
          name: "q",
          in: "query",
          required: true,
          description: "Mots cherchés (2 à 100 caractères)",
          schema: { type: "string", minLength: 2, maxLength: 100 },
        },
        {
          name: "limit",
          in: "query",
          description: "Fiches renvoyées (10 par défaut, 20 au plus)",
          schema: { type: "integer", minimum: 1, maximum: 20, default: 10 },
        },
      ],
      responses: {
        "200": json("VendorListingPage", "Fiches en ligne correspondantes"),
        "400": problem("Paramètres invalides"),
        ...vendorErrors,
      },
    },
  },
  "/api/v1/vendors/listings/{listingId}": {
    get: {
      tags: ["Produits des vendeurs"],
      summary: "Une fiche en ligne (page « Vendre ce produit »)",
      description: `${VENDOR_RULES}\n\nS7.5-T03 : déclinaisons de la fiche et \`myOfferId\` (offre de la boutique, s'il y en a une).`,
      operationId: "getVendorListing",
      security: bearer,
      parameters: [listingIdParam],
      responses: {
        "200": json("VendorListing", "La fiche en ligne"),
        "400": problem("Identifiant invalide"),
        ...vendorErrors,
        "404": problem("`FICHE_INTROUVABLE` (inconnue, pas en ligne ou fusionnée)"),
      },
    },
  },
  "/api/v1/vendors/products/{productId}/corrections": {
    post: {
      tags: ["Produits des vendeurs"],
      summary: "Proposer une correction de la fiche à l'équipe",
      description: `${VENDOR_RULES}\n\nS7.5-T03 : seulement pour une fiche **en ligne** sur laquelle la boutique vend (avant la publication, elle modifie sa fiche elle-même). Message libre de 10 à 500 caractères ; 10 propositions ouvertes au plus par boutique. Inscrit au journal d'audit (« listing.correction_proposed »).`,
      operationId: "proposeListingCorrection",
      security: bearer,
      parameters: [productIdParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("CorrectionCreateRequest") } },
      },
      responses: {
        "201": json("ListingCorrection", "La proposition envoyée"),
        "400": problem("Corps invalide"),
        ...vendorErrors,
        "404": problem("`PRODUIT_INTROUVABLE`"),
        "409": problem(
          "`STATUT_PRODUIT_INCOMPATIBLE` (fiche pas encore en ligne), `TROP_DE_CORRECTIONS` ou `BOUTIQUE_OCCUPEE`",
        ),
        "422": problem("`PRODUIT_INVALIDE` (longueur du message)"),
      },
    },
  },
  "/api/v1/vendors/listings/{listingId}/offer": {
    post: {
      tags: ["Produits des vendeurs"],
      summary: "Vendre ce produit : offre sur une fiche en ligne (en ligne tout de suite)",
      description: `${VENDOR_RULES}\n\nS7.5-T02 (choix du 2026-10-20) : une offre n'a ni texte ni photo à vérifier ; elle est en ligne tout de suite et inscrite au journal d'audit. Une seule offre par boutique et par fiche. Chaque ligne désigne une déclinaison de la fiche.`,
      operationId: "createOffer",
      security: bearer,
      parameters: [listingIdParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("OfferCreateRequest") } },
      },
      responses: {
        "201": vendorProduct("L'offre créée (statut « published »)"),
        "400": problem("Corps invalide"),
        ...vendorErrors,
        "404": problem("`FICHE_INTROUVABLE`"),
        "409": problem(
          "`DEJA_EN_VENTE` (modifier l'offre existante), `FICHE_NON_PUBLIEE` ou `BOUTIQUE_OCCUPEE`",
        ),
        "422": problem("`DECLINAISON_INTROUVABLE` ou `PRODUIT_INVALIDE` (prix, stock, doublon)"),
      },
    },
  },
  "/api/v1/moderation/products": {
    get: {
      tags: ["Modération"],
      summary: "Produits à modérer, de la demande la plus ancienne à la plus récente",
      description: `${MODERATION_RULES}\n\nPage suivante : repasser \`nextCursor\` dans \`after\`.`,
      operationId: "listProductsToModerate",
      security: bearer,
      parameters: [
        ...pageParams(
          ["pending", "published", "rejected"],
          "pending (par défaut) : la file à examiner",
        ),
        {
          name: "discount",
          in: "query",
          description: `\`strong\` : seulement les produits dont une variante en vente a une remise de ${STRONG_DISCOUNT_PERCENT} % ou plus`,
          schema: { type: "string", enum: ["strong"] },
        },
      ],
      responses: {
        "200": json("ModerationProductPage", "Une page de produits"),
        "400": problem("Paramètre invalide"),
        ...moderationErrors,
      },
    },
  },
  "/api/v1/moderation/products/{productId}": {
    get: {
      tags: ["Modération"],
      summary: "Un produit de vendeur",
      description: MODERATION_RULES,
      operationId: "getProductToModerate",
      security: bearer,
      parameters: [productIdParam],
      responses: {
        "200": json("ModerationProduct", "Le produit et sa boutique"),
        "400": problem("Identifiant invalide"),
        ...moderationErrors,
        "404": problem("`PRODUIT_INTROUVABLE`"),
      },
    },
  },
  "/api/v1/moderation/products/{productId}/approve": {
    post: {
      tags: ["Modération"],
      summary: "Valider un produit (visible des clients)",
      description: MODERATION_RULES,
      operationId: "approveProduct",
      security: bearer,
      parameters: [productIdParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("ProductApproval") } },
      },
      responses: {
        "200": json("ModerationProduct", "Le produit après la décision"),
        "400": problem("Identifiant invalide"),
        ...moderationErrors,
        "404": problem("`PRODUIT_INTROUVABLE`"),
        "409": problem(
          "`STATUT_PRODUIT_INCOMPATIBLE` (pas en attente), `PRODUIT_MODIFIE` (le vendeur l'a renvoyé depuis votre lecture : relire) ou `BOUTIQUE_OCCUPEE`",
        ),
      },
    },
  },
  "/api/v1/moderation/products/{productId}/reject": {
    post: {
      tags: ["Modération"],
      summary: "Refuser un produit (motif montré au vendeur)",
      description: MODERATION_RULES,
      operationId: "rejectProduct",
      security: bearer,
      parameters: [productIdParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("ProductModerationReason") } },
      },
      responses: {
        "200": json("ModerationProduct", "Le produit après la décision"),
        "400": problem("Corps ou identifiant invalide"),
        ...moderationErrors,
        "404": problem("`PRODUIT_INTROUVABLE`"),
        "409": problem(
          "`STATUT_PRODUIT_INCOMPATIBLE` (pas en attente), `PRODUIT_MODIFIE` (le vendeur l'a renvoyé depuis votre lecture : relire) ou `BOUTIQUE_OCCUPEE`",
        ),
        "422": problem("`PRODUIT_INVALIDE` : motif trop court ou trop long"),
      },
    },
  },
  "/api/v1/moderation/listings": {
    get: {
      tags: ["Modération"],
      summary: "Fiches communes (équipe)",
      description: LISTING_RULES,
      operationId: "listAdminListings",
      security: bearer,
      parameters: [
        {
          name: "q",
          in: "query",
          description: "Mots cherchés (titre, marque, catégorie)",
          schema: { type: "string", maxLength: 100 },
        },
        ...pageParams(
          ["draft", "pending", "published", "rejected", "archived"],
          "Statut de la fiche (toutes par défaut)",
        ),
      ],
      responses: {
        "200": json("AdminListingPage", "Fiches, de la plus récente à la plus ancienne"),
        "400": problem("Paramètres invalides"),
        ...moderationErrors,
      },
    },
  },
  "/api/v1/moderation/listings/{listingId}": {
    get: {
      tags: ["Modération"],
      summary: "Une fiche et toutes ses offres",
      description: LISTING_RULES,
      operationId: "getAdminListing",
      security: bearer,
      parameters: [listingIdParam],
      responses: {
        "200": json("AdminListingDetail", "La fiche et ses offres, tous statuts"),
        "400": problem("Identifiant invalide"),
        ...moderationErrors,
        "404": problem("`FICHE_INTROUVABLE`"),
      },
    },
    patch: {
      tags: ["Modération"],
      summary: "Corriger une fiche (contenu, déclinaisons renommées ou ajoutées)",
      description: `${LISTING_RULES}\n\nRègles du contenu : celles d'un produit de vendeur. Une déclinaison n'est jamais retirée (elle peut figurer dans des commandes). Inscrit au journal d'audit (« listing.updated »).`,
      operationId: "updateAdminListing",
      security: bearer,
      parameters: [listingIdParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("ListingUpdateRequest") } },
      },
      responses: {
        "200": adminListing("La fiche corrigée"),
        "400": problem("Corps invalide"),
        ...moderationErrors,
        "404": problem("`FICHE_INTROUVABLE` (ou fusionnée)"),
        "409": problem("`BOUTIQUE_OCCUPEE`"),
        "422": problem("`PRODUIT_INVALIDE`, `CATEGORIE_INCONNUE` ou `DECLINAISON_INTROUVABLE`"),
      },
    },
  },
  "/api/v1/moderation/listings/{listingId}/images/{imageId}": {
    delete: {
      tags: ["Modération"],
      summary: "Retirer une photo d'une fiche (effacée)",
      description: `${LISTING_RULES}\n\nLa photo n'est plus jamais servie ; son empreinte reste au journal d'audit (« listing.image_removed »).`,
      operationId: "removeAdminListingImage",
      security: bearer,
      parameters: [
        listingIdParam,
        {
          name: "imageId",
          in: "path",
          required: true,
          description: "Identifiant de la photo",
          schema: { type: "string", format: "uuid" },
        },
      ],
      responses: {
        "200": adminListing("La fiche sans la photo"),
        "400": problem("Identifiant invalide"),
        ...moderationErrors,
        "404": problem("`FICHE_INTROUVABLE` ou `PHOTO_INTROUVABLE`"),
      },
    },
  },
  "/api/v1/moderation/listings/{listingId}/merge": {
    post: {
      tags: ["Modération"],
      summary: "Fusionner un doublon dans une fiche en ligne",
      description: `${LISTING_RULES}\n\nLes offres du doublon passent sur la fiche cible ; chaque déclinaison vendue doit correspondre à une déclinaison de la cible. Une boutique qui vend sur les deux fiches bloque la fusion. L'adresse du doublon mène ensuite à la cible. Paniers et commandes ne changent pas. Inscrit au journal d'audit (« listing.merged »).`,
      operationId: "mergeAdminListing",
      security: bearer,
      parameters: [listingIdParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("ListingMergeRequest") } },
      },
      responses: {
        "200": json("ListingMergeResult", "La fiche cible et le nombre d'offres déplacées"),
        "400": problem("Corps invalide"),
        ...moderationErrors,
        "404": problem("`FICHE_INTROUVABLE`"),
        "409": problem("`FUSION_IMPOSSIBLE` ou `BOUTIQUE_OCCUPEE`"),
        "422": problem("`DECLINAISON_INTROUVABLE`"),
      },
    },
  },
  "/api/v1/moderation/listing-corrections": {
    get: {
      tags: ["Modération"],
      summary: "Propositions de correction des vendeurs",
      description: `${LISTING_RULES}\n\nS7.5-T03 : ouvertes (par défaut, de la plus ancienne à la plus récente) ou closes ; d'une fiche (\`listingId\`) ou de toutes.`,
      operationId: "listListingCorrections",
      security: bearer,
      parameters: [
        {
          name: "status",
          in: "query",
          description: "Ouvertes ou closes",
          schema: { type: "string", enum: ["open", "closed"], default: "open" },
        },
        {
          name: "listingId",
          in: "query",
          description: "Seulement celles de cette fiche",
          schema: { type: "string", format: "uuid" },
        },
        {
          name: "limit",
          in: "query",
          description: "Propositions par page (50 par défaut, 100 au plus)",
          schema: { type: "integer", minimum: 1, maximum: 100, default: 50 },
        },
        {
          name: "after",
          in: "query",
          description: "`nextCursor` de la page précédente",
          schema: { type: "string" },
        },
      ],
      responses: {
        "200": json("ListingCorrectionPage", "Propositions"),
        "400": problem("Paramètres invalides"),
        ...moderationErrors,
      },
    },
  },
  "/api/v1/moderation/listing-corrections/{correctionId}/close": {
    post: {
      tags: ["Modération"],
      summary: "Clore une proposition de correction",
      description: `${LISTING_RULES}\n\nAprès avoir corrigé la fiche (ou sans suite), avec une réponse facultative montrée au vendeur. Inscrit au journal d'audit (« listing.correction_closed »).`,
      operationId: "closeListingCorrection",
      security: bearer,
      parameters: [
        {
          name: "correctionId",
          in: "path",
          required: true,
          description: "Identifiant de la proposition",
          schema: { type: "string", format: "uuid" },
        },
      ],
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("CorrectionCloseRequest") } },
      },
      responses: {
        "200": json("ListingCorrection", "La proposition close"),
        "400": problem("Corps invalide"),
        ...moderationErrors,
        "404": problem("`CORRECTION_INTROUVABLE`"),
        "409": problem("`STATUT_PRODUIT_INCOMPATIBLE` (déjà close) ou `BOUTIQUE_OCCUPEE`"),
        "422": problem("`PRODUIT_INVALIDE` (réponse trop longue)"),
      },
    },
  },
  "/api/v1/moderation/offers/{productId}/withdraw": {
    post: {
      tags: ["Modération"],
      summary: "Retirer une offre (motif montré au vendeur)",
      description: `${LISTING_RULES}\n\nPrix abusif, contrefaçon… L'offre est refusée avec un motif ; pour revenir, elle repasse par la modération. Une offre de la boutique Kemdia est archivée. Inscrit au journal d'audit (« offer.withdrawn »).`,
      operationId: "withdrawOffer",
      security: bearer,
      parameters: [productIdParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("OfferWithdrawRequest") } },
      },
      responses: {
        "200": json("ModerationProduct", "L'offre retirée"),
        "400": problem("Corps invalide"),
        ...moderationErrors,
        "404": problem("`PRODUIT_INTROUVABLE`"),
        "409": problem(
          "`STATUT_PRODUIT_INCOMPATIBLE` (déjà retirée ou archivée) ou `BOUTIQUE_OCCUPEE`",
        ),
        "422": problem("`PRODUIT_INVALIDE` (motif de 5 à 300 caractères)"),
      },
    },
  },
};

const imageIdParam = {
  name: "imageId",
  in: "path",
  required: true,
  description: "Identifiant de la photo (celui de son adresse `/images/v/<id>.webp`)",
  schema: { type: "string", format: "uuid" },
};
const webp = (description: string) => ({
  description,
  headers: {
    ETag: { description: "Empreinte de la photo", schema: { type: "string" } },
    "Cache-Control": { description: "`private, no-store`", schema: { type: "string" } },
  },
  content: { "image/webp": { schema: { type: "string", format: "binary" } } },
});
const PHOTO_RULES = [
  "Photos d'un produit de **ma** boutique (S6-T04, ADR-0035), 10 au plus. Fichier **JPEG, PNG ou WebP** de **5 Mo** au plus, 200 pixels au moins de chaque côté, 40 mégapixels au plus en JPEG ordinaire, 12,5 en PNG ou JPEG progressif, 4 en WebP ou PNG entrelacé.",
  "Le fichier n'est jamais gardé tel quel : il est **réencodé en WebP** (1 600 px et vignette de 480 px), redressé, et **toutes ses métadonnées sont retirées** (position GPS, appareil). Le format est reconnu par le contenu, pas par le nom ni le type annoncé.",
  "Ajouter une photo **renvoie le produit en modération** (BR-003) ; la retirer ou changer l'ordre ne le fait pas. Une photo n'est servie au public que si son produit est validé et sa boutique active.",
].join("\n\n");

export const productImagePaths = {
  "/api/v1/vendors/products/{productId}/images": {
    post: {
      tags: ["Produits des vendeurs"],
      summary: "Ajouter une photo (le produit repasse en modération)",
      description: `${PHOTO_RULES}\n\nCorps : **le fichier lui-même** (pas de formulaire ni de JSON), avec l'en-tête \`Content-Type\` \`image/jpeg\`, \`image/png\` ou \`image/webp\`. 20 envois par minute et par compte.`,
      operationId: "addVendorProductImage",
      security: bearer,
      parameters: [productIdParam],
      requestBody: {
        required: true,
        content: {
          "image/jpeg": { schema: { type: "string", format: "binary" } },
          "image/png": { schema: { type: "string", format: "binary" } },
          "image/webp": { schema: { type: "string", format: "binary" } },
        },
      },
      responses: {
        "201": vendorProduct(
          "Le produit, en attente de modération, avec la nouvelle photo en dernier",
        ),
        "400": problem("Identifiant invalide"),
        ...vendorErrors,
        "404": problem("`PRODUIT_INTROUVABLE`"),
        "409": problem(
          "`TROP_DE_PHOTOS` (10 déjà), `STATUT_PRODUIT_INCOMPATIBLE` (archivé), `TROP_DE_PRODUITS_EN_ATTENTE` ou `BOUTIQUE_OCCUPEE`",
        ),
        "413": problem(
          "Fichier de plus de 5 Mo, image de trop de pixels ou trop longue à traiter (`IMAGE_TROP_GRANDE`)",
        ),
        "415": problem("`FORMAT_IMAGE_INVALIDE` : pas un JPEG, PNG ou WebP lisible"),
        "422": problem("`IMAGE_TROP_PETITE` : moins de 200 pixels d'un côté"),
        "429": problem(
          "Trop d'envois de photos par minute pour ce compte, ou en même temps (`TROP_DE_REQUETES`) sur toute l'API : réessayer après `Retry-After` secondes",
        ),
      },
    },
    put: {
      tags: ["Produits des vendeurs"],
      summary: "Changer l'ordre des photos (sans nouvelle modération)",
      description: `${PHOTO_RULES}\n\nToutes les photos du produit, chacune une fois ; la première devient la principale.`,
      operationId: "reorderVendorProductImages",
      security: bearer,
      parameters: [productIdParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("ProductImageOrderRequest") } },
      },
      responses: {
        "200": vendorProduct("Le produit, photos dans le nouvel ordre"),
        "400": problem("Corps invalide"),
        ...vendorErrors,
        "404": problem("`PRODUIT_INTROUVABLE`"),
        "409": problem("`BOUTIQUE_OCCUPEE`"),
        "422": problem("`PRODUIT_INVALIDE` : liste différente des photos du produit"),
      },
    },
  },
  "/api/v1/vendors/products/{productId}/images/{imageId}": {
    get: {
      tags: ["Produits des vendeurs"],
      summary: "Voir une photo (quel que soit le statut du produit)",
      description: PHOTO_RULES,
      operationId: "getVendorProductImage",
      security: bearer,
      parameters: [productIdParam, imageIdParam],
      responses: {
        "200": webp("La grande image (WebP)"),
        "304": { description: "Inchangée (`If-None-Match`)" },
        "400": problem("Identifiant invalide"),
        ...vendorErrors,
        "404": problem("`PRODUIT_INTROUVABLE` ou `PHOTO_INTROUVABLE`"),
      },
    },
    delete: {
      tags: ["Produits des vendeurs"],
      summary: "Retirer une photo (tout de suite, effacée)",
      description: `${PHOTO_RULES}\n\nLa photo est effacée et n'est plus jamais servie (les copies en cache disparaissent en quelques minutes). Inscrit au journal d'audit.`,
      operationId: "deleteVendorProductImage",
      security: bearer,
      parameters: [productIdParam, imageIdParam],
      responses: {
        "200": vendorProduct("Le produit sans cette photo"),
        "400": problem("Identifiant invalide"),
        ...vendorErrors,
        "404": problem("`PRODUIT_INTROUVABLE` ou `PHOTO_INTROUVABLE`"),
        "409": problem("`BOUTIQUE_OCCUPEE`"),
      },
    },
  },
  "/api/v1/moderation/products/{productId}/images/{imageId}": {
    get: {
      tags: ["Modération"],
      summary: "Voir une photo d'un produit à modérer",
      description: `${MODERATION_RULES}\n\nQuel que soit le statut du produit : la modération voit ce qu'elle valide. 120 photos par minute.`,
      operationId: "getModerationProductImage",
      security: bearer,
      parameters: [productIdParam, imageIdParam],
      responses: {
        "200": webp("La grande image (WebP)"),
        "304": { description: "Inchangée (`If-None-Match`)" },
        "400": problem("Identifiant invalide"),
        ...moderationErrors,
        "404": problem("`PRODUIT_INTROUVABLE` ou `PHOTO_INTROUVABLE`"),
      },
    },
  },
};

// --- Commandes des vendeurs (S6-T07, ADR-0038 ; BR-013) ---

const referenceParam = {
  name: "reference",
  in: "path",
  required: true,
  description: "Numéro de la commande (« KMD-7F3K9Q »)",
  schema: { type: "string", pattern: "^KMD-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$" },
};
const VENDOR_ORDER_RULES = [
  "Rôle **vendeur** ET boutique **active** (vérifiée dans la transaction). Seules les commandes **confirmées** (payées, ou paiement à la livraison) qui contiennent un produit de la boutique apparaissent ; une autre commande est introuvable.",
  "Le vendeur ne voit que **ses** articles et la **ville** de livraison : ni le nom, ni le téléphone, ni l'adresse du client.",
  "Il a **24 heures** pour accepter ou refuser. Quand toutes les boutiques de la commande ont accepté, elle passe « en préparation ». Un **refus** (motif gardé par Kemdia, jamais montré au client) ou l'**absence de réponse** annule la commande **entière** : stock remis en vente, coupon rendu, remboursement « à faire » si elle était payée. Chaque décision est inscrite au journal d'audit ; un e-mail prévient le vendeur de chaque nouvelle commande.",
].join("\n\n");
const vendorOrderErrors = {
  ...vendorErrors,
  "404": problem("`COMMANDE_INTROUVABLE`"),
};
const vendorDecision = (summary: string, operationId: string, refuse: boolean) => ({
  post: {
    tags: ["Commandes des vendeurs"],
    summary,
    description: VENDOR_ORDER_RULES,
    operationId,
    security: bearer,
    parameters: [referenceParam],
    ...(refuse
      ? {
          requestBody: {
            required: true,
            content: { "application/json": { schema: ref("VendorOrderRefuseRequest") } },
          },
        }
      : {}),
    responses: {
      "200": json(
        "VendorOrder",
        refuse
          ? "La commande après le refus (annulée) ; déjà refusée : renvoyée telle quelle"
          : "La commande après l'acceptation ; déjà acceptée : renvoyée telle quelle",
      ),
      "400": problem(refuse ? "Corps ou numéro invalide" : "Numéro invalide"),
      ...vendorOrderErrors,
      "409": problem(
        "`DECISION_IMPOSSIBLE` (déjà décidée, commande annulée, délai passé), `ANNULATION_IMPOSSIBLE` (déjà encaissée en espèces) ou `BOUTIQUE_OCCUPEE` (réessayer)",
      ),
      ...(refuse ? { "422": problem("`MOTIF_REFUS_INVALIDE` : motif de 5 à 300 caractères") } : {}),
    },
  },
});

export const vendorOrderPaths = {
  "/api/v1/vendors/orders": {
    get: {
      tags: ["Commandes des vendeurs"],
      summary: "Commandes de ma boutique, de la plus récente à la plus ancienne",
      description: VENDOR_ORDER_RULES,
      operationId: "listVendorOrders",
      security: bearer,
      parameters: [
        {
          name: "status",
          in: "query",
          description:
            "Seulement : `pending` (à traiter), `accepted`, `refused`, `expired` (sans réponse à temps) ou `cancelled` (annulée autrement)",
          schema: {
            type: "string",
            enum: ["pending", "accepted", "refused", "expired", "cancelled"],
          },
        },
        {
          name: "limit",
          in: "query",
          description: "Commandes par page (20 par défaut, 50 au plus)",
          schema: { type: "integer", minimum: 1, maximum: 50, default: 20 },
        },
        {
          name: "before",
          in: "query",
          description: "`nextCursor` de la page précédente",
          schema: { type: "string" },
        },
      ],
      responses: {
        "200": json("VendorOrderPage", "Une page de commandes"),
        "400": problem("Paramètre invalide"),
        ...vendorErrors,
      },
    },
  },
  "/api/v1/vendors/orders/{reference}": {
    get: {
      tags: ["Commandes des vendeurs"],
      summary: "Une commande de ma boutique (mes articles, la ville de livraison)",
      description: VENDOR_ORDER_RULES,
      operationId: "getVendorOrder",
      security: bearer,
      parameters: [referenceParam],
      responses: {
        "200": json("VendorOrder", "La commande, vue par la boutique"),
        "400": problem("Numéro invalide"),
        ...vendorOrderErrors,
      },
    },
  },
  "/api/v1/vendors/orders/{reference}/accept": vendorDecision(
    "Accepter la commande",
    "acceptVendorOrder",
    false,
  ),
  "/api/v1/vendors/orders/{reference}/refuse": vendorDecision(
    "Refuser la commande (elle est annulée entière)",
    "refuseVendorOrder",
    true,
  ),

  ...kycPaths(),
};

// --- Vérification des vendeurs, KYC (S6-T08, ADR-0039 ; BR-024) ---

function kycPaths() {
  const KYC_RULES = [
    "Rôle **vendeur** et boutique **active**. Un KYC non validé bloque seulement les **versements** (BR-024), pas les ventes.",
    "Numéro de la pièce, compte de versement et photos sont **chiffrés** (AES-256-GCM) ; le vendeur ne revoit que les 4 derniers caractères et la liste des photos reçues. Photos exigées : recto ; verso sauf passeport ; extrait RCCM pour une entreprise.",
    "Modifiable « en préparation » ou après un refus ; envoyé, il attend l'équipe ; validé, il ne change plus (service client). Sans clé de chiffrement sur le serveur : `KYC_INDISPONIBLE` (503).",
  ].join("\n\n");
  const ADMIN_KYC_RULES = [
    "Réservé au rôle **catalogue** et aux **administrateurs**, session confirmée par la double authentification depuis moins de 15 minutes.",
    "Seuls les dossiers **envoyés** sont visibles (un brouillon reste chez le vendeur). Ouvrir un dossier (numéros complets) et regarder une photo sont **inscrits au journal d'audit**. Photos effacées **30 jours après la décision**.",
  ].join("\n\n");
  const kycErrors = {
    ...vendorErrors,
    "503": problem("`KYC_INDISPONIBLE` : clé de chiffrement absente sur le serveur"),
  };
  const kindParam = {
    name: "kind",
    in: "path",
    required: true,
    description: "`id_front` (recto), `id_back` (verso) ou `rccm` (extrait RCCM)",
    schema: { type: "string", enum: ["id_front", "id_back", "rccm"] },
  };
  const adminKycErrors = {
    ...adminErrors,
    "404": problem("`KYC_INTROUVABLE` (aucun dossier envoyé pour cette boutique)"),
    "503": problem("`KYC_INDISPONIBLE`"),
  };
  const adminDecision = (summary: string, operationId: string, withReason: boolean) => ({
    post: {
      tags: ["Vérification des vendeurs"],
      summary,
      description: ADMIN_KYC_RULES,
      operationId,
      security: bearer,
      parameters: [shopIdParam],
      ...(withReason
        ? {
            requestBody: {
              required: true,
              content: { "application/json": { schema: ref("ShopDecisionReason") } },
            },
          }
        : {}),
      responses: {
        "204": { description: "Décision enregistrée (photos effacées dans 30 jours)" },
        "400": problem("Identifiant invalide"),
        ...adminKycErrors,
        "409": problem("`STATUT_KYC_INCOMPATIBLE` (le dossier n'est pas en attente)"),
        ...(withReason ? { "422": problem("`KYC_INVALIDE` : motif de 5 à 300 caractères") } : {}),
      },
    },
  });
  return {
    "/api/v1/vendors/kyc": {
      get: {
        tags: ["Vérification des vendeurs"],
        summary: "Mon dossier de vérification",
        description: KYC_RULES,
        operationId: "getVendorKyc",
        security: bearer,
        responses: {
          "200": json("VendorKyc", "Le dossier (numéros masqués)"),
          ...kycErrors,
          "404": problem("`KYC_INTROUVABLE` : pas encore de dossier"),
        },
      },
      put: {
        tags: ["Vérification des vendeurs"],
        summary: "Créer ou modifier mon dossier (il repasse en préparation)",
        description: KYC_RULES,
        operationId: "saveVendorKyc",
        security: bearer,
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("KycRequest") } },
        },
        responses: {
          "200": json("VendorKyc", "Le dossier enregistré"),
          ...kycErrors,
          "409": problem("`STATUT_KYC_INCOMPATIBLE` (dossier envoyé ou validé)"),
          "422": problem("`KYC_INVALIDE` (champ en cause dans le message)"),
        },
      },
    },
    "/api/v1/vendors/kyc/documents/{kind}": {
      post: {
        tags: ["Vérification des vendeurs"],
        summary: "Envoyer une photo du dossier (remplace la précédente)",
        description: `${KYC_RULES}\n\nCorps : le fichier lui-même (JPEG, PNG ou WebP, 5 Mo au plus, 300 px au moins de chaque côté). Réencodé en WebP sans métadonnées, puis chiffré. 10 envois par minute au plus.`,
        operationId: "uploadVendorKycDocument",
        security: bearer,
        parameters: [kindParam],
        requestBody: {
          required: true,
          content: {
            "image/jpeg": { schema: { type: "string", format: "binary" } },
            "image/png": { schema: { type: "string", format: "binary" } },
            "image/webp": { schema: { type: "string", format: "binary" } },
          },
        },
        responses: {
          "200": json("VendorKyc", "Le dossier à jour"),
          ...kycErrors,
          "404": problem("`KYC_INTROUVABLE` : remplir le dossier d'abord"),
          "409": problem("`STATUT_KYC_INCOMPATIBLE`"),
          "413": problem("`IMAGE_TROP_GRANDE`"),
          "415": problem("`FORMAT_IMAGE_INVALIDE`"),
          "422": problem("`IMAGE_TROP_PETITE` ou `KYC_INVALIDE` (photo non demandée)"),
        },
      },
    },
    "/api/v1/vendors/kyc/submit": {
      post: {
        tags: ["Vérification des vendeurs"],
        summary: "Envoyer mon dossier à l'équipe Kemdia",
        description: KYC_RULES,
        operationId: "submitVendorKyc",
        security: bearer,
        responses: {
          "200": json("VendorKyc", "Le dossier, en attente"),
          ...kycErrors,
          "404": problem("`KYC_INTROUVABLE`"),
          "409": problem("`KYC_INCOMPLET` (photos manquantes) ou `STATUT_KYC_INCOMPATIBLE`"),
        },
      },
    },
    "/api/v1/admin/kyc": {
      get: {
        tags: ["Vérification des vendeurs"],
        summary: "File des dossiers envoyés (du plus ancien envoi au plus récent)",
        description: ADMIN_KYC_RULES,
        operationId: "listKyc",
        security: bearer,
        parameters: pageParams(["pending", "approved", "rejected"], "Seulement ce statut").map(
          (p) =>
            p.name === "limit"
              ? { ...p, description: "Dossiers par page (50 par défaut, 100 au plus)" }
              : p,
        ),
        responses: {
          "200": json("AdminKycPage", "Une page de dossiers"),
          "400": problem("Paramètre invalide"),
          ...adminErrors,
          "503": problem("`KYC_INDISPONIBLE`"),
        },
      },
    },
    "/api/v1/admin/kyc/{shopId}": {
      get: {
        tags: ["Vérification des vendeurs"],
        summary: "Un dossier, numéros complets (consultation au journal d'audit)",
        description: ADMIN_KYC_RULES,
        operationId: "getKyc",
        security: bearer,
        parameters: [shopIdParam],
        responses: {
          "200": json("AdminKyc", "Le dossier"),
          "400": problem("Identifiant invalide"),
          ...adminKycErrors,
        },
      },
    },
    "/api/v1/admin/kyc/{shopId}/documents/{kind}": {
      get: {
        tags: ["Vérification des vendeurs"],
        summary: "Une photo du dossier, déchiffrée (consultation au journal d'audit)",
        description: ADMIN_KYC_RULES,
        operationId: "getKycDocument",
        security: bearer,
        parameters: [shopIdParam, kindParam],
        responses: {
          "200": {
            description: "La photo (WebP), jamais mise en cache",
            content: { "image/webp": { schema: { type: "string", format: "binary" } } },
          },
          "400": problem("Paramètre invalide"),
          ...adminKycErrors,
          "404": problem(
            "`KYC_INTROUVABLE` ou `DOCUMENT_INTROUVABLE` (jamais envoyée, ou effacée)",
          ),
        },
      },
    },
    "/api/v1/admin/kyc/{shopId}/approve": adminDecision("Valider le dossier", "approveKyc", false),
    "/api/v1/admin/kyc/{shopId}/reject": adminDecision(
      "Refuser le dossier (motif montré au vendeur)",
      "rejectKyc",
      true,
    ),
  };
}

const followSlug = {
  name: "slug",
  in: "path",
  required: true,
  description: "Adresse de la boutique",
  schema: { type: "string" },
};
/** Suivre une boutique (S9-T17, ADR-0080). */
export const shopFollowPaths = {
  "/api/v1/shop-follows": {
    get: {
      tags: ["Boutiques"],
      summary: "Boutiques que je suis",
      operationId: "listFollowedShops",
      security: bearer,
      responses: { "200": json("FollowedShops", "Boutiques actives suivies"), ...sessionErrors },
    },
    patch: {
      tags: ["Boutiques"],
      summary: "Recevoir ou non les nouveautés par e-mail",
      description: "Un e-mail par semaine au plus, toutes boutiques réunies.",
      operationId: "updateFollowSettings",
      security: bearer,
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("FollowSettingsRequest") } },
      },
      responses: { "200": json("FollowedShops", "Réglage enregistré"), ...sessionErrors },
    },
  },
  "/api/v1/shop-follows/unsubscribe": {
    post: {
      tags: ["Boutiques"],
      summary: "Arrêter les e-mails depuis le lien d'un e-mail (sans session)",
      operationId: "unsubscribeFollowEmails",
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("FollowUnsubscribeRequest") } },
      },
      responses: {
        "204": { description: "E-mails arrêtés ; les boutiques restent suivies" },
        "400": problem("Jeton mal formé"),
        "404": problem("`LIEN_ARRET_INVALIDE`"),
        "429": problem("Trop de requêtes"),
      },
    },
  },
  "/api/v1/shop-follows/{slug}": {
    get: {
      tags: ["Boutiques"],
      summary: "Est-ce que je suis cette boutique ?",
      operationId: "getShopFollow",
      security: bearer,
      parameters: [followSlug],
      responses: { "200": json("ShopFollowStatus", "Suivie ou non"), ...sessionErrors },
    },
    put: {
      tags: ["Boutiques"],
      summary: "Suivre une boutique",
      description: "Sans effet si elle est déjà suivie. 200 boutiques au plus.",
      operationId: "followShop",
      security: bearer,
      parameters: [followSlug],
      responses: {
        "200": json("ShopFollowStatus", "Suivie"),
        ...sessionErrors,
        "404": problem("`BOUTIQUE_INTROUVABLE` : inconnue ou pas active"),
        "409": problem("`TROP_DE_BOUTIQUES_SUIVIES` ou `BOUTIQUE_OCCUPEE`"),
      },
    },
    delete: {
      tags: ["Boutiques"],
      summary: "Ne plus suivre une boutique",
      operationId: "unfollowShop",
      security: bearer,
      parameters: [followSlug],
      responses: {
        "200": json("ShopFollowStatus", "Plus suivie"),
        ...sessionErrors,
        "404": problem("`BOUTIQUE_INTROUVABLE`"),
      },
    },
  },
  "/api/v1/vendors/shop/followers": {
    get: {
      tags: ["Boutiques"],
      summary: "Nombre de clients qui suivent ma boutique",
      operationId: "countShopFollowers",
      security: bearer,
      responses: {
        "200": json("ShopFollowerCount", "Nombre, jamais les noms"),
        ...sessionErrors,
        "404": problem("`BOUTIQUE_INTROUVABLE`"),
      },
    },
  },
};
