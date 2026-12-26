import { Inject, Injectable, Logger } from "@nestjs/common";
import { AccountDirectory } from "../../identity/index.js";
import { NOTICE_MAX_ATTEMPTS } from "../domain/vendor-notice.js";
import {
  SHOP_REPOSITORY,
  VENDOR_NOTICE_MAILER,
  VENDOR_NOTICE_OUTBOX,
  type ShopRepository,
  type VendorNoticeMailer,
  type VendorNoticeOutbox,
} from "./ports.js";

/** Avis jamais partis (envoi en panne) : effacés après 7 jours, le vendeur voit la décision dans son espace. */
const KEEP_MS = 7 * 24 * 60 * 60_000;

/**
 * E-mails des décisions de l'équipe au vendeur (S9-T15, ADR-0078) : boutique, produits, vérification, logo et
 * couverture. Même méthode que « nouvelle commande » (S6-T07) : envoyés APRÈS la décision, réservés avant l'envoi,
 * 5 essais au plus. Tous les avis en attente d'une boutique partent dans UN e-mail.
 */
@Injectable()
export class VendorNotifier {
  private readonly logger = new Logger("Avis aux vendeurs (e-mails)");
  /** Horloge (remplaçable dans les tests). */
  clock: () => Date = () => new Date();

  constructor(
    @Inject(VENDOR_NOTICE_OUTBOX) private readonly outbox: VendorNoticeOutbox,
    @Inject(SHOP_REPOSITORY) private readonly shops: Pick<ShopRepository, "findById">,
    @Inject(AccountDirectory) private readonly directory: Pick<AccountDirectory, "contactOf">,
    @Inject(VENDOR_NOTICE_MAILER) private readonly mailer: VendorNoticeMailer,
  ) {}

  /** Envoie les e-mails dont c'est l'heure ; renvoie le nombre envoyé. */
  async sendPending(limit = 20): Promise<number> {
    const now = this.clock();
    await this.outbox.purge(new Date(now.getTime() - KEEP_MS));
    if (!this.mailer.available) return 0;
    let sent = 0;
    for (const shopId of await this.outbox.dueShops(now, limit)) {
      const notices = await this.outbox.claim(shopId, this.clock());
      if (notices.length === 0) continue;
      const ids = notices.map((notice) => notice.id);
      const shop = await this.shops.findById(shopId);
      const contact = shop?.ownerAccountId
        ? await this.directory.contactOf(shop.ownerAccountId)
        : null;
      if (!shop || !contact?.email) {
        await this.outbox.remove(ids);
        this.logger.warn(`boutique ${shopId} sans adresse e-mail vérifiée, envoi abandonné`);
        continue;
      }
      try {
        await this.mailer.send(contact.email, {
          firstName: contact.firstName,
          shopName: shop.name,
          notices,
        });
      } catch (error) {
        // Ni l'adresse ni le contenu dans les journaux
        const last = notices.some((notice) => notice.attempts >= NOTICE_MAX_ATTEMPTS);
        this.logger.warn(
          `boutique ${shopId} : e-mail impossible${last ? ` — abandonné après ${NOTICE_MAX_ATTEMPTS} essais` : ""} : ${
            error instanceof Error ? error.message : "erreur inconnue"
          }`,
        );
        continue;
      }
      await this.outbox.remove(ids);
      sent++;
    }
    return sent;
  }
}
