import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { Email } from "../../../mail/mail-transport.js";
import { MailFollowMailer } from "./follow-mailer.js";

const product = (i: number, shopName = "Chez Awa") => ({
  id: String(i),
  title: `Pagne <${i}>`,
  slug: `pagne-${i}`,
  price: 5000,
  shopName,
});
const TOKEN = randomUUID();

async function sent(products: ReturnType<typeof product>[]): Promise<Email> {
  const box: Email[] = [];
  const mailer = new MailFollowMailer(
    { name: "test", send: (email) => Promise.resolve(void box.push(email)) },
    "https://kemdia.example",
  );
  await mailer.send("awa@exemple.ga", { firstName: "Awa", unsubscribeToken: TOKEN, products });
  return box[0]!;
}

describe("E-mail des nouveautés (S9-T17)", () => {
  it("liens du site, textes échappés, arrêt en un clic", async () => {
    const email = await sent([product(1)]);
    expect(email.subject).toBe("Nouveautés de la boutique « Chez Awa »");
    expect(email.html).toContain("Pagne &lt;1&gt;");
    expect(email.html).not.toContain("<1>");
    expect(email.text).toContain("https://kemdia.example/produit/pagne-1");
    const stop = `https://kemdia.example/arreter-les-emails?jeton=${TOKEN}`;
    expect(email.text).toContain(stop);
    expect(email.headers).toEqual({ "List-Unsubscribe": `<${stop}>` });
  });

  it("plusieurs boutiques : 12 produits montrés, le reste compté", async () => {
    const email = await sent(
      Array.from({ length: 15 }, (_, i) => product(i, i % 2 ? "Chez Awa" : "Chez Ali")),
    );
    expect(email.subject).toBe("15 nouveautés dans vos boutiques suivies");
    expect(email.html.match(/<li>/g)).toHaveLength(12);
    expect(email.text).toContain("Et 3 autres");
  });

  it("sans adresse du site : aucun envoi (pas de lien d'arrêt possible)", () => {
    const transport = { name: "test", send: () => Promise.resolve() };
    expect(new MailFollowMailer(transport, null).available).toBe(false);
    expect(new MailFollowMailer(null, "https://kemdia.example").available).toBe(false);
  });
});
