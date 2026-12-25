import { fireEvent, render, screen } from "@testing-library/react";
import { UnrecognizedActionError } from "next/dist/client/components/unrecognized-action-error";
import { describe, expect, it, vi } from "vitest";
import type { BannerDraft } from "@/lib/banners/presets";
import { BannerForm } from "./BannerForm";

const save = vi.hoisted(() => vi.fn());
vi.mock("@/lib/staff/actions", () => ({ saveBannerAction: save }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));

const draft: BannerDraft = {
  title: "Joyeux Noël",
  subtitle: null,
  buttonLabel: null,
  link: null,
  theme: "christmas",
  startsOn: null,
  endsOn: null,
  published: true,
};
const submit = () => fireEvent.submit(screen.getByLabelText(/Titre/).closest("form")!);

describe("formulaire d'une publicité (S9-T09)", () => {
  it("site qui ne répond pas : message clair et saisie gardée, pas de page d'erreur", async () => {
    save.mockImplementationOnce(async () => {
      throw new Error("An unexpected response was received from the server.");
    });
    render(<BannerForm id="b1" draft={draft} />);
    fireEvent.change(screen.getByLabelText(/Titre/), { target: { value: "Nouveau titre" } });
    submit();
    expect(await screen.findByText(/Le site n'a pas répondu/)).toBeInTheDocument();
    expect(screen.queryByText(/dans la liste/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Titre/)).toHaveValue("Nouveau titre");
  });

  it("création : prévient qu'elle a peut-être été enregistrée", async () => {
    save.mockImplementationOnce(async () => {
      throw new TypeError("Failed to fetch");
    });
    render(<BannerForm draft={draft} />);
    submit();
    expect(await screen.findByText(/déjà dans la liste/)).toBeInTheDocument();
  });

  it("page ouverte avant une mise en ligne : dit de recharger, pas de réessayer", async () => {
    save.mockImplementationOnce(async () => {
      throw new UnrecognizedActionError("Server Action not found");
    });
    render(<BannerForm id="b1" draft={draft} />);
    submit();
    expect(await screen.findByText(/vient d'être mis à jour/)).toBeInTheDocument();
    expect(screen.queryByText(/attendez une minute/)).not.toBeInTheDocument();
  });
});
