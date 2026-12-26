/** Nouvelles envoyées au vendeur par e-mail (S9-T15, ADR-0078). */
export type VendorNoticeKind =
  | "shop_requested"
  | "shop_approved"
  | "shop_reopened"
  | "shop_rejected"
  | "shop_suspended"
  | "product_approved"
  | "product_rejected"
  | "offer_withdrawn"
  | "correction_closed"
  | "kyc_approved"
  | "kyc_rejected"
  | "image_approved"
  | "image_rejected";

export interface VendorNotice {
  kind: VendorNoticeKind;
  /** Sujet : la dernière décision sur un même sujet remplace l'avis pas encore envoyé. */
  topic: string;
  /** Titre du produit, ou sorte d'image. */
  subject?: string | null;
  /** Motif écrit par l'équipe pour le vendeur. */
  reason?: string | null;
}

export const NOTICE_MAX_ATTEMPTS = 5;
/** Produits et images : on attend un peu, pour réunir plusieurs décisions dans un seul e-mail. */
const GROUPING_MS = 10 * 60_000;

export const noticeDelayMs = (kind: VendorNoticeKind): number =>
  kind.startsWith("shop_") || kind.startsWith("kyc_") ? 0 : GROUPING_MS;
