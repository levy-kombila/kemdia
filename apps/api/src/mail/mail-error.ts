/** Échec d'un envoi : ce qu'il faut savoir pour décider d'un nouvel essai (S9-T17). */
export class MailError extends Error {
  constructor(
    message: string,
    /**
     * - `refused` : ce message ou ce destinataire est refusé, les autres peuvent partir ;
     * - `unknown` : pas de réponse à temps, l'e-mail est peut-être parti ;
     * - `down` : service injoignable, clé refusée ou quota épuisé, rien ne partira pour le moment.
     */
    readonly kind: "refused" | "unknown" | "down",
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "MailError";
  }
}

export const mailErrorKind = (status: number): MailError["kind"] =>
  status >= 400 && status < 500 && ![401, 402, 403, 407, 408, 429].includes(status)
    ? "refused"
    : "down";
