import { MAX_FOLLOWED_SHOPS } from "@kemdia/contracts/constants";

/** Messages des boutiques suivies (S9-T17), écrits pour un client. */
const MESSAGES: Record<string, string> = {
  BOUTIQUE_INTROUVABLE: "Cette boutique n'est plus ouverte sur Kemdia.",
  TROP_DE_BOUTIQUES_SUIVIES: `Vous suivez déjà ${MAX_FOLLOWED_SHOPS} boutiques : retirez-en une avant d'en ajouter.`,
  BOUTIQUE_OCCUPEE: "Réessayez dans un instant.",
  SESSION_INVALIDE: "Votre session a expiré : reconnectez-vous.",
  TROP_DE_REQUETES: "Trop de demandes. Patientez un instant avant de réessayer.",
};

export const followMessage = (code: string): string =>
  Object.hasOwn(MESSAGES, code)
    ? MESSAGES[code]!
    : "Service momentanément indisponible. Réessayez dans quelques instants.";

/** Adresse d'une boutique : seulement cette forme entre dans un chemin de l'API ou du site. */
export const isShopSlug = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
