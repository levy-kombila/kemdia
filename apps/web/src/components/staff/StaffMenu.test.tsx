import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import type { Role } from "@kemdia/contracts/constants";
import { StaffMenu } from "./StaffMenu";

/** Liens de la colonne (le menu du téléphone a les mêmes). */
function linksFor(roles: Role[]) {
  const { container, unmount } = render(<StaffMenu section="accueil" roles={roles} />);
  const labels = [...container.querySelectorAll("nav > div a")].map((a) => a.textContent.trim());
  const phone = [...container.querySelectorAll("details a")].map((a) => a.textContent.trim());
  expect(phone).toEqual(labels);
  unmount();
  return labels;
}

it("menu de l'équipe (S9-T03) : chaque rôle ne voit que ses liens", () => {
  expect(linksFor(["support"])).toEqual(["Tableau de bord", "Clients", "Signalements", "Sécurité"]);
  expect(linksFor(["finance"])).toContain("Encaissements");
  expect(linksFor(["finance"])).not.toContain("Boutiques");
  expect(linksFor(["catalog"])).not.toContain("Utilisateurs");
  expect(linksFor(["admin"])).toHaveLength(20);
});

it("page ouverte indiquée ; aucun titre de groupe vide", () => {
  render(<StaffMenu section="clients" roles={["support"]} />);
  expect(screen.getAllByRole("link", { name: "Clients" })[0]).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(screen.queryByText("Finance")).toBeNull();
});
