import type { MailTransport } from "../../../mail/mail-transport.js";
import type { DueNotice, VendorNews, VendorNoticeMailer } from "../application/ports.js";
import { clean, escape } from "./vendor-order-mailer.js";

/** Lignes détaillées au plus dans un e-mail. */
const MAX_LINES = 20;
const IMAGES: Record<string, string> = { logo: "logo", cover: "photo de couverture" };

/** `subject` : objet de l'e-mail quand il n'y a que cette nouvelle ; `line` : la phrase dans l'e-mail. */
export function describeNotice(notice: DueNotice, shopName: string) {
  const shop = `« ${clean(shopName, 60)} »`;
  const item = `« ${clean(notice.subject ?? "", 120)} »`;
  const image = IMAGES[notice.subject ?? ""] ?? "image";
  const why = clean(notice.reason ?? "", 300);
  const reason = why ? ` Motif : ${why}${/[.!?…]$/.test(why) ? "" : "."}` : "";
  switch (notice.kind) {
    case "shop_requested":
      return {
        subject: "Votre demande de boutique est bien reçue",
        line: `Nous avons bien reçu votre demande pour la boutique ${shop}. L'équipe Kemdia l'examine et vous écrira dès sa décision.`,
      };
    case "shop_approved":
      return {
        subject: "Votre boutique est validée",
        line: `Bonne nouvelle : votre boutique ${shop} est validée. Vous pouvez y ajouter vos produits.`,
      };
    case "shop_reopened":
      return {
        subject: "Votre boutique est de nouveau ouverte",
        line: `Votre boutique ${shop} est de nouveau ouverte : vos produits validés sont visibles.`,
      };
    case "shop_rejected":
      return {
        subject: "Votre demande de boutique n'est pas acceptée",
        line: `Votre demande pour la boutique ${shop} n'est pas acceptée.${reason} Vous pouvez la corriger et l'envoyer de nouveau.`,
      };
    case "shop_suspended":
      return {
        subject: "Votre boutique est suspendue",
        line: `Votre boutique ${shop} est suspendue : ses produits ne sont plus visibles.${reason}`,
      };
    case "product_approved":
      return {
        subject: "Votre produit est validé",
        line: `${item} : produit validé.`,
      };
    case "product_rejected":
      return {
        subject: "Votre produit est à corriger",
        line: `${item} : produit refusé.${reason} Corrigez-le, puis envoyez-le de nouveau.`,
      };
    case "offer_withdrawn":
      return {
        subject: "Votre produit est retiré de la vente",
        line: `${item} : produit retiré de la vente par l'équipe.${reason}`,
      };
    case "correction_closed":
      return {
        subject: "Votre proposition de correction est traitée",
        line: `Votre proposition de correction d'une fiche est traitée.${reason.replace(" Motif", " Réponse")}`,
      };
    case "kyc_approved":
      return {
        subject: "Votre vérification est acceptée",
        line: "Votre dossier de vérification est accepté.",
      };
    case "kyc_rejected":
      // Motif jamais dans l'e-mail : il peut parler d'une pièce d'identité
      return {
        subject: "Votre vérification est à corriger",
        line: "Votre dossier de vérification est à corriger. Le motif est dans votre espace vendeur, page « Vérification ».",
      };
    case "image_approved":
      return {
        subject: "Votre image est en ligne",
        line: `Votre ${image} est en ligne.`,
      };
    case "image_rejected":
      return {
        subject: "Votre image est à changer",
        line: `Votre ${image} est refusé${notice.subject === "logo" ? "" : "e"}.${reason}`,
      };
  }
}

/** Même transport que les codes et les factures (`EMAIL_TRANSPORT`, ADR-0016) : aucune nouvelle variable. */
export class MailVendorNoticeMailer implements VendorNoticeMailer {
  readonly available: boolean;

  constructor(
    private readonly transport: MailTransport | null,
    /** `PUBLIC_SITE_URL`, comme les codes d'identité */
    private readonly siteUrl: string | null = null,
  ) {
    this.available = transport !== null;
  }

  async send(to: string, news: VendorNews): Promise<void> {
    if (!this.transport) throw new Error("aucun envoi d'e-mail configuré");
    const described = news.notices.map((notice) => describeNotice(notice, news.shopName));
    const lines = described.slice(0, MAX_LINES).map((d) => d.line);
    const more = described.length - lines.length;
    if (more > 0) lines.push(`Et ${more} autre${more > 1 ? "s" : ""} dans votre espace vendeur.`);
    const single = described.length === 1;
    const intro = `${clean(news.firstName, 60) || "Bonjour"},`;
    const about = `Voici les nouvelles de votre boutique « ${clean(news.shopName, 60)} » :`;
    const end = [
      // Cette page convient à tous : demande en attente ou refusée, boutique active ou suspendue
      this.siteUrl
        ? `Votre espace vendeur : ${this.siteUrl}/vendeur`
        : "Pour en savoir plus, ouvrez votre espace vendeur sur Kemdia.",
      "L'équipe Kemdia",
    ];
    const p = (text: string) => `<p>${escape(text)}</p>`;
    await this.transport.send({
      to,
      subject: single
        ? described[0]!.subject
        : `${described.length} nouvelles de votre boutique Kemdia`,
      text: (single
        ? [intro, ...lines, ...end]
        : [intro, about, lines.map((line) => `- ${line}`).join("\n"), ...end]
      ).join("\n\n"),
      // Chaque texte est échappé (noms saisis par le vendeur, motifs saisis par l'équipe)
      html: single
        ? [intro, ...lines, ...end].map(p).join("")
        : `${p(intro)}${p(about)}<ul>${lines.map((l) => `<li>${escape(l)}</li>`).join("")}</ul>${end.map(p).join("")}`,
      tag: "kemdia-vendeurs",
    });
  }
}
