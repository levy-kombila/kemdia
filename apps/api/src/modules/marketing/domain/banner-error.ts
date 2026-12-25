/** Codes d'erreur métier des publicités (S9-T07), stables : renvoyés par l'API. */
export type BannerErrorCode =
  /** Texte, lien ou dates refusés (détail dans le message). */
  | "PUBLICITE_INVALIDE"
  /** Publicité inconnue (ou supprimée), ou image absente. */
  | "PUBLICITE_INTROUVABLE"
  /** Trop de publicités enregistrées : en supprimer d'abord. */
  | "TROP_DE_PUBLICITES"
  /** Image refusée : format, taille ou dimensions. */
  | "IMAGE_PUBLICITE_INVALIDE";

export class BannerError extends Error {
  constructor(
    readonly code: BannerErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "BannerError";
  }
}
