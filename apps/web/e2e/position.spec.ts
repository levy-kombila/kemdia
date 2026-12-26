import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** Position du client (S9-T21, ADR-0084) : lue après un clic, jamais envoyée au serveur. */
const OWENDO = { latitude: 0.2954, longitude: 9.5012 };

test("ville trouvée avec la position : le client choisit ensuite son quartier", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(OWENDO);
  const leaks: string[] = [];
  page.on("request", (req) => {
    const sent = `${req.url()} ${req.postData() ?? ""}`;
    if (/0\.29\d*|9\.50\d*/.test(decodeURIComponent(sent))) leaks.push(req.url());
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: /Choisir ma ville/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Trouver ma ville avec ma position" }).click();
  await expect(dialog.getByRole("status")).toContainText("Vous êtes près de Libreville");
  await expect(dialog.getByLabel("Ville", { exact: true })).toHaveValue("libreville");
  const { violations } = await new AxeBuilder({ page }).include("dialog").analyze();
  expect(violations).toEqual([]);
  await dialog.getByLabel(/Quartier/).selectOption("Owendo — Akournam 1");
  await dialog.getByRole("button", { name: "Enregistrer ma ville" }).click();
  await expect(dialog).toBeHidden();
  expect(leaks).toEqual([]);
});

test("accord refusé : un message, et la liste reste utilisable", async ({ page, context }) => {
  await context.clearPermissions();
  await page.goto("/");
  await page
    .getByRole("button", { name: /Choisir ma ville/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Trouver ma ville avec ma position" }).click();
  await expect(dialog.getByRole("status")).toContainText(/pas autorisé|introuvable/);
  await dialog.getByLabel("Ville", { exact: true }).selectOption("oyem");
  await dialog.getByRole("button", { name: "Enregistrer ma ville" }).click();
  await expect(dialog).toBeHidden();
});
