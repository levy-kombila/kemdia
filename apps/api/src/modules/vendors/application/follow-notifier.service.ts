import { Inject, Injectable, Logger } from "@nestjs/common";
import { AccountDirectory } from "../../identity/index.js";
import { MailError } from "../../../mail/mail-error.js";
import {
  FOLLOW_MAILER,
  FOLLOW_REPOSITORY,
  NEWS_CATALOG,
  type FollowMailer,
  type FollowRepository,
  type NewsCatalog,
} from "./ports.js";

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
/** Un e-mail par client et par semaine au plus. */
const EVERY_MS = 7 * DAY;
/** Une nouveauté attend un jour : le vendeur a le temps d'ajouter les autres. */
const SETTLE_MS = DAY;
/** Par jour, sur les 300 e-mails gratuits de Brevo : le reste est pour les codes, les factures et les vendeurs. */
export const FOLLOW_EMAILS_PER_DAY = 100;
const PER_PASS = 25;
/** Nouveautés lues pour un client. */
const NEWS_LIMIT = 100;

/**
 * E-mail hebdomadaire des nouveautés (S9-T17, ADR-0080). Chaque envoi est réservé d'abord ; il n'est
 * annulé que si l'échec est certain (jamais deux fois le même e-mail). Une panne arrête le passage, une adresse refusée
 * non : elle ne bloque pas les autres clients.
 */
@Injectable()
export class FollowNotifier {
  private readonly logger = new Logger("Boutiques suivies (e-mails)");
  /** Horloge (remplaçable dans les tests). */
  clock: () => Date = () => new Date();

  constructor(
    @Inject(FOLLOW_REPOSITORY) private readonly follows: FollowRepository,
    @Inject(NEWS_CATALOG) private readonly catalog: NewsCatalog,
    @Inject(AccountDirectory) private readonly directory: Pick<AccountDirectory, "contactOf">,
    @Inject(FOLLOW_MAILER) private readonly mailer: FollowMailer,
  ) {}

  async sendPending(): Promise<number> {
    if (!this.mailer.available) return 0;
    const start = this.clock();
    // De 8 h à 20 h, heure de Libreville (UTC+1 toute l'année)
    const hour = (start.getUTCHours() + 1) % 24;
    if (hour < 8 || hour >= 20) return 0;
    const used = await this.follows.emailedSince(new Date(start.getTime() - DAY));
    const limit = Math.min(PER_PASS, FOLLOW_EMAILS_PER_DAY - used);
    if (limit <= 0) return 0;
    let sent = 0;
    for (const follower of await this.follows.due({
      lastEmailBefore: new Date(start.getTime() - EVERY_MS),
      newsBefore: new Date(start.getTime() - SETTLE_MS),
      limit,
    })) {
      const now = this.clock();
      if (!(await this.follows.claim(follower, now))) continue;
      try {
        const contact = await this.directory.contactOf(follower.accountId);
        const products = await this.catalog.visibleOffers(
          await this.follows.newsFor(follower, now, NEWS_LIMIT),
        );
        if (!contact?.email || products.length === 0) {
          await this.follows.release(follower, now, true);
          continue;
        }
        await this.mailer.send(contact.email, {
          firstName: contact.firstName,
          unsubscribeToken: follower.unsubscribeToken,
          products,
        });
        sent++;
      } catch (error) {
        const kind = error instanceof MailError ? error.kind : "down";
        // Ni adresse ni contenu dans les journaux
        this.logger.warn(
          `envoi impossible (${kind}) : ${error instanceof Error ? error.message : "erreur inconnue"}`,
        );
        // Refusé pour ce client, ou peut-être parti : la réservation reste, nouvel essai dans une semaine
        if (kind === "down") await this.follows.release(follower, now, false);
        if (kind !== "refused") break;
      }
    }
    return sent;
  }
}
