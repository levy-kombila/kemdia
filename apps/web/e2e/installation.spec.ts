import { expect, test } from "@playwright/test";

test("le site est installable : fiche liée à la page, icônes servies (S9-T18)", async ({
  page,
}) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toBe("/manifest.webmanifest");
  const res = await page.request.get(href!);
  expect(res.headers()["content-type"]).toContain("application/manifest+json");
  const { icons } = (await res.json()) as { icons: { src: string }[] };
  expect(icons.length).toBeGreaterThan(0);
  for (const { src } of icons) {
    const icon = await page.request.get(src);
    expect(icon.status(), src).toBe(200);
    expect(icon.headers()["content-type"], src).toBe("image/png");
  }
});

test("« Installer l'application » : visible dans le pied de page, expliqué au centre d'aide (S9-T18)", async ({
  page,
}) => {
  await page.goto("/infos/centre-aide#installer");
  await expect(page.locator("#installer")).toBeInViewport();
  await expect(page.locator("#installer")).toContainText("Sur l'écran d'accueil");
  await expect(page.getByRole("link", { name: "Installer l'application" })).toHaveAttribute(
    "href",
    "/infos/centre-aide#installer",
  );
});
