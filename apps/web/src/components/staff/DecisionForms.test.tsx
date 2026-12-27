import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DeleteForm } from "./DecisionForms";

const NONE = {
  orders: 0,
  unfinished: 0,
  delivered: 0,
  deliveredAmount: 0,
  lastDeliveredAt: null,
};
const show = (past: Parameters<typeof DeleteForm>[0]["past"]) =>
  render(<DeleteForm action={vi.fn()} hidden={{}} name="Chez Awa" max={120} past={past} />);
const box = () => screen.queryByRole("checkbox", { hidden: true });

describe("suppression d'une boutique qui a eu des commandes (S9-T31)", () => {
  it("elle a vendu : le montant à régler et la case à cocher", () => {
    const { container } = show({
      orders: 3,
      unfinished: 1,
      delivered: 2,
      deliveredAmount: 45_000,
      lastDeliveredAt: "2026-11-02T10:00:00.000Z",
    });
    expect(container.textContent).toMatch(/45\s000/);
    expect(container.textContent).toContain("dont 1 à terminer");
    expect(box()).toBeInTheDocument();
  });

  it("aucune vente : pas de case ; chiffres illisibles : la case reste", () => {
    const { unmount } = show(NONE);
    expect(box()).toBeNull();
    unmount();
    show(null);
    expect(box()).toBeInTheDocument();
  });
});
