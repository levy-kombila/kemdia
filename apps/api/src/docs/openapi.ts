import { openApiComponentSchemas } from "@kemdia/contracts";
import { catalogPaths } from "../modules/catalog/interface/catalog.openapi.js";
import { adminPaths, supportPaths } from "../modules/identity/interface/admin.openapi.js";
import { cartPaths } from "../modules/orders/interface/cart.openapi.js";
import { codSettingsPaths } from "../modules/orders/interface/cod-settings.openapi.js";
import { couponPaths } from "../modules/orders/interface/coupon.openapi.js";
import { paymentPaths } from "../modules/payments/interface/payments.openapi.js";
import { orderPaths } from "../modules/orders/interface/order.openapi.js";
import { identityPaths } from "../modules/identity/interface/identity.openapi.js";
import { shippingPaths } from "../modules/shipping/interface/shipping.openapi.js";
import { privacyPaths } from "../modules/privacy/interface/privacy.openapi.js";
import { reviewsPaths } from "../modules/reviews/interface/reviews.openapi.js";
import { betaPaths } from "../modules/identity/interface/beta.openapi.js";
import { feedbackPaths } from "../modules/feedback/interface/feedback.openapi.js";
import { marketingPaths } from "../modules/marketing/interface/marketing.openapi.js";
import { catalogImportPaths } from "../modules/vendors/interface/catalog-import.openapi.js";
import {
  productImagePaths,
  shopFollowPaths,
  shopImagePaths,
  vendorOrderPaths,
  vendorProductPaths,
  vendorsPaths,
} from "../modules/vendors/interface/vendors.openapi.js";

/** Version du contrat HTTP (indépendante de la version de l'image) : à augmenter à chaque changement de l'API. */
export const API_CONTRACT_VERSION = "2.15.0";

/** Document OpenAPI complet de l'API, généré à partir des schémas réellement utilisés. */
export function buildOpenApiDocument(): Record<string, unknown> {
  return {
    openapi: "3.1.0",
    info: {
      title: "API Kemdia",
      version: API_CONTRACT_VERSION,
      description: [
        "API de la plateforme e-commerce Kemdia (Gabon). Montants en FCFA entiers (BR-004), identifiants UUID (BR-042).",
        "",
        "- Erreurs : format Problem Details (RFC 9457), message en français, identifiant de requête.",
        "- Limitation de débit : par adresse IP et par minute ; en cas de dépassement, 429 et en-tête `Retry-After`.",
        "- Cache : les lectures du catalogue peuvent être gardées 60 s (`Cache-Control`).",
        "- Erreurs métier : champ `code` stable (ex. `CODE_INVALIDE`), à utiliser plutôt que le texte du message.",
        "- Rôles (S4-T06) : `client`, `vendor`, `moderator`, `admin`, cumulables ; voir le tag Administration.",
        "- Limites par compte (S4-T07) : sur chaque route connectée (120/min par défaut), 429 `TROP_DE_REQUETES` + `Retry-After`.",
        "- Le serveur du site transmet l'adresse du visiteur (`X-Kemdia-Client-IP`), crue seulement avec sa clé interne.",
        "- Panier (S5-T01) : un panier par compte connecté, revérifié dans le catalogue à chaque réponse ; jamais de prix reçu du site.",
        "- Commandes (S5-T02) : créées depuis le panier du compte, stock réservé dans la même transaction, idempotentes (`idempotencyKey`).",
        "- Coupons (S5-T03) : un par commande, sur les articles seulement, utilisation comptée avec la commande et rendue si elle est annulée.",
        "- Paiements (S5-T04) : Mobile Money en 3 essais au plus ; paiement à la livraison réglé par l'administrateur ; remboursements suivis à la main.",
        "- Factures (S5-T06) : établies au paiement reçu, avoir à l'annulation, numéros par année sans trou, PDF et e-mail.",
        "- Notifications de l'opérateur (S5-T05) : signées (HMAC-SHA256, 5 minutes), rejeu ignoré ; bac à sable avec téléphone simulé en local et en démo.",
        "- Boutiques (S6-T01) : un client demande à ouvrir sa boutique ; un administrateur la valide (rôle vendeur accordé), la refuse ou la suspend.",
        "- Double authentification (S6-T03) : obligatoire pour les modérateurs et administrateurs sur les routes d'équipe (`DEUX_FACTEURS_A_ACTIVER`, `DEUX_FACTEURS_REQUIS`).",
        "- Produits des vendeurs (S6-T02) : invisibles jusqu'à leur validation par la modération (BR-003) ; cachés si la boutique est suspendue.",
        "- Photos des vendeurs (S6-T04) : fichier envoyé tel quel (JPEG, PNG, WebP, 5 Mo), réencodé en WebP sans métadonnées ; publiques seulement pour un produit visible.",
        "- Commandes des vendeurs (S6-T07) : chaque boutique accepte ou refuse sa part dans les 24 h (BR-013) ; un refus ou l'absence de réponse annule la commande entière.",
        "- Vitrine (S9-T05) : ventes fermées (`SALES_OPEN`), ni devis ni nouvelle commande (403 `VENTES_FERMEES`) ; tout le reste fonctionne.",
        "- Données personnelles (S7-T08) : copie JSON, suppression du compte par le titulaire, comptes effacés après 3 ans sans connexion (prévenus 30 jours avant).",
      ].join("\n"),
    },
    servers: [{ url: "/", description: "Même adresse que cette documentation" }],
    tags: [
      {
        name: "Catalogue",
        description: "Catégories, produits, variantes, disponibilité (module catalog)",
      },
      {
        name: "Identité",
        description:
          "Inscription et vérification par code (module identity) ; appelées par le serveur du site",
      },
      {
        name: "Administration",
        description:
          "Rôles des comptes et journal d'audit (S4-T06) : administrateurs à double authentification confirmée depuis moins de 15 minutes (S6-T03)",
      },
      {
        name: "Double authentification",
        description:
          "Second facteur de l'équipe (S6-T03, MED-15) : application d'authentification, codes de secours",
      },
      {
        name: "Panier",
        description:
          "Panier serveur du compte connecté (module orders, S5-T01) ; appelé par le serveur du site",
      },
      {
        name: "Commandes",
        description:
          "Commandes du compte connecté (module orders, S5-T02) : stock réservé dans la même transaction (BR-012)",
      },
      {
        name: "Paiements",
        description:
          "Paiement Mobile Money d'une commande du compte connecté (module payments, S5-T04)",
      },
      {
        name: "Bac à sable",
        description:
          "Téléphone simulé de l'opérateur Mobile Money (S5-T05) : poste de développement et démo seulement",
      },
      {
        name: "Avis",
        description:
          "Avis des clients sur les fiches (module reviews, S8-T01) : achat livré obligatoire, commentaires lus par l'équipe Catalogue",
      },
      {
        name: "Bêta",
        description:
          "Bêta fermée (S8-T02) : inscription réservée aux adresses invitées par l'administrateur, quand il le décide",
      },
      {
        name: "Import du catalogue",
        description:
          "Vrai catalogue importé par l'équipe Catalogue depuis un fichier CSV (S8-T03) : vérification, puis import tout ou rien",
      },
      {
        name: "Signalements",
        description:
          "« Signaler un problème » (module feedback, S8-T02) : envoyé par un compte connecté, suivi par le service client",
      },
      {
        name: "Publicités",
        description:
          "Publicités du carrousel de l'accueil (module marketing, S9-T07) : images, textes et dates gérés par l'équipe Catalogue",
      },
      {
        name: "Livraisons",
        description:
          "Barème de livraison et suivi des expéditions par l'équipe (module shipping, S7-T01) ; part de Kemdia sur les frais (BR-021)",
      },
      {
        name: "Données personnelles",
        description:
          "Droits du titulaire (module privacy, S7-T08) : copie de ses données, suppression du compte (loi n°001/2011 modifiée, APDPVP)",
      },
      {
        name: "Boutiques",
        description:
          "Boutiques des vendeurs (module vendors, S6-T01) : demande du compte connecté, examen par l'administration",
      },
      {
        name: "Produits des vendeurs",
        description:
          "Produits de la boutique du compte connecté (module vendors, S6-T02) : création, modification, archivage",
      },
      {
        name: "Commandes des vendeurs",
        description:
          "Commandes de la boutique du compte connecté (module vendors, S6-T07) : accepter ou refuser dans les 24 h",
      },
      {
        name: "Modération",
        description:
          "Validation ou refus des produits des vendeurs (S6-T02, BR-003) : modérateurs et administrateurs",
      },
      { name: "Supervision", description: "État du service" },
    ],
    paths: {
      "/api/health": {
        get: {
          tags: ["Supervision"],
          summary: "État de l'API et de la base de données",
          operationId: "health",
          responses: {
            "200": {
              description: "Tout fonctionne",
              content: { "application/json": { schema: { $ref: "#/components/schemas/Health" } } },
            },
            "503": {
              description: "Base de données indisponible",
              content: { "application/json": { schema: { $ref: "#/components/schemas/Health" } } },
            },
          },
        },
      },
      "/api/health/live": {
        get: {
          tags: ["Supervision"],
          summary: "L'API tourne-t-elle ? (sans interroger la base)",
          operationId: "healthLive",
          responses: {
            "200": {
              description: "L'API répond",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["status", "version"],
                    properties: { status: { const: "ok" }, version: { type: "string" } },
                  },
                },
              },
            },
          },
        },
      },
      ...catalogPaths,
      ...identityPaths,
      ...adminPaths,
      ...supportPaths,
      ...cartPaths,
      ...orderPaths,
      ...couponPaths,
      ...codSettingsPaths,
      ...paymentPaths,
      ...vendorsPaths,
      ...shopImagePaths,
      ...shopFollowPaths,
      ...vendorProductPaths,
      ...vendorOrderPaths,
      ...productImagePaths,
      ...shippingPaths,
      ...privacyPaths,
      ...reviewsPaths,
      ...betaPaths,
      ...feedbackPaths,
      ...marketingPaths,
      ...catalogImportPaths,
    },
    // Schémas du contrat partagé avec le site (@kemdia/contracts)
    components: {
      schemas: openApiComponentSchemas(),
      securitySchemes: {
        session: {
          type: "http",
          scheme: "bearer",
          description:
            "Jeton de session (43 caractères) reçu à la connexion ; envoyé par le serveur du site",
        },
      },
    },
  };
}
