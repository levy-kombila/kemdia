import type { MailTransport } from "../../../mail/mail-transport.js";
import type { FollowMailer, FollowNews, NewsProduct } from "../application/ports.js";
import { clean, escape } from "./vendor-order-mailer.js";

/** Produits montrés au plus. */
const MAX_PRODUCTS = 12;
const money = (amount: number) => `${new Intl.NumberFormat("fr-FR").format(amount)} FCFA`;

/** Nouveautés des boutiques suivies (S9-T17). Le lien d'arrêt est obligatoire : sans adresse du site, rien ne part. */
export class MailFollowMailer implements FollowMailer {
  readonly available: boolean;

  constructor(
    private readonly transport: MailTransport | null,
    private readonly siteUrl: string | null,
  ) {
    this.available = transport !== null && siteUrl !== null;
  }

  async send(to: string, news: FollowNews): Promise<void> {
    if (!this.transport || !this.siteUrl) throw new Error("aucun envoi d'e-mail configuré");
    const shown = news.products.slice(0, MAX_PRODUCTS);
    const more = news.products.length - shown.length;
    const byShop = new Map<string, NewsProduct[]>();
    for (const product of shown)
      byShop.set(product.shopName, [...(byShop.get(product.shopName) ?? []), product]);
    const shops = [...byShop].map(([name, products]) => ({
      name: clean(name, 60),
      products: products.map((product) => ({
        label: `${clean(product.title, 120)} — ${money(product.price)}`,
        url: `${this.siteUrl}/produit/${encodeURIComponent(product.slug)}`,
      })),
    }));
    const hello = `${clean(news.firstName, 60) || "Bonjour"},`;
    const intro = "Voici les nouveautés des boutiques que vous suivez sur Kemdia :";
    const rest = more > 0 ? `Et ${more} autre${more > 1 ? "s" : ""} sur Kemdia.` : null;
    const stop = `${this.siteUrl}/arreter-les-emails?jeton=${news.unsubscribeToken}`;
    const count = news.products.length;
    const link = (url: string, label: string) => `<a href="${escape(url)}">${escape(label)}</a>`;
    await this.transport.send({
      to,
      subject:
        shops.length === 1
          ? `Nouveautés de la boutique « ${shops[0]!.name} »`
          : `${count} nouveautés dans vos boutiques suivies`,
      text: [
        hello,
        intro,
        ...shops.map(({ name, products }) =>
          [name, ...products.map((p) => `- ${p.label}\n  ${p.url}`)].join("\n"),
        ),
        ...(rest ? [rest] : []),
        "L'équipe Kemdia",
        `Vous recevez cet e-mail, un par semaine au plus, car vous suivez ces boutiques. Pour ne plus le recevoir : ${stop}`,
      ].join("\n\n"),
      html: [
        `<p>${escape(hello)}</p><p>${escape(intro)}</p>`,
        ...shops.map(
          ({ name, products }) =>
            `<p><strong>${escape(name)}</strong></p><ul>${products
              .map((p) => `<li>${link(p.url, p.label)}</li>`)
              .join("")}</ul>`,
        ),
        ...(rest ? [`<p>${escape(rest)}</p>`] : []),
        `<p>${escape("L'équipe Kemdia")}</p>`,
        `<p><small>Vous recevez cet e-mail, un par semaine au plus, car vous suivez ces boutiques. ${link(stop, "Ne plus le recevoir")}</small></p>`,
      ].join(""),
      headers: { "List-Unsubscribe": `<${stop}>` },
      tag: "kemdia-boutiques-suivies",
    });
  }
}
