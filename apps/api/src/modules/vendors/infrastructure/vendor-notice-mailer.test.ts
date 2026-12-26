import { describe, expect, it } from "vitest";
import type { Email } from "../../../mail/mail-transport.js";
import type { DueNotice } from "../application/ports.js";
import { MailVendorNoticeMailer } from "./vendor-notice-mailer.js";

const notice = (kind: DueNotice["kind"], extra: Partial<DueNotice> = {}): DueNotice => ({
  id: "1",
  kind,
  subject: null,
  reason: null,
  attempts: 1,
  ...extra,
});

async function sent(notices: DueNotice[], shopName = "Chez Awa"): Promise<Email> {
  const box: Email[] = [];
  const mailer = new MailVendorNoticeMailer(
    {
      name: "test",
      send: (email) => Promise.resolve(void box.push(email)),
    },
    "https://kemdia.example",
  );
  await mailer.send("awa@exemple.ga", { firstName: "Awa", shopName, notices });
  return box[0]!;
}

describe("E-mails des décisions aux vendeurs (S9-T15)", () => {
  it("une nouvelle : objet précis, phrase simple", async () => {
    const email = await sent([notice("shop_approved")]);
    expect(email.subject).toBe("Votre boutique est validée");
    expect(email.text).toContain("votre boutique « Chez Awa » est validée");
    expect(email.text).not.toContain("Voici les nouvelles");
    expect(email.text).toContain("https://kemdia.example/vendeur");
  });

  it("plusieurs nouvelles : un seul e-mail, 20 lignes au plus", async () => {
    const email = await sent(
      Array.from({ length: 23 }, (_, i) => notice("product_approved", { subject: `Pagne ${i}` })),
    );
    expect(email.subject).toBe("23 nouvelles de votre boutique Kemdia");
    expect(email.html.match(/<li>/g)).toHaveLength(21);
    expect(email.text).toContain("Et 3 autres");
  });

  it("textes saisis : échappés, sur une ligne ; motif de vérification jamais écrit", async () => {
    const email = await sent(
      [
        notice("product_rejected", { subject: "<b>Pagne</b>", reason: "Photo\nfloue" }),
        notice("kyc_rejected", { reason: "Pièce 123456" }),
      ],
      '<img src="x">',
    );
    expect(email.html).toContain("&lt;b&gt;Pagne&lt;/b&gt;");
    expect(email.html).not.toMatch(/<b>|<img/);
    expect(email.text).toContain("Motif : Photo floue. Corrigez-le");
    expect(email.text).not.toContain("123456");
  });

  it("sans envoi configuré : indisponible", async () => {
    const mailer = new MailVendorNoticeMailer(null);
    expect(mailer.available).toBe(false);
    await expect(
      mailer.send("a@b.ga", { firstName: "", shopName: "", notices: [] }),
    ).rejects.toThrow();
  });
});
