import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askToInstall } from "@/lib/install-prompt";
import { InstallAppLink } from "./InstallAppLink";

function offer(prompt = vi.fn(() => Promise.resolve())) {
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt });
  window.dispatchEvent(event);
  return { event, prompt };
}

const push = vi.fn();
const onChosen = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

describe("« Installer l'application » (S9-T18)", () => {
  beforeEach(() => {
    onChosen.mockClear();
    render(<InstallAppLink onChosen={onChosen} />);
  });
  afterEach(() => {
    window.dispatchEvent(new Event("appinstalled"));
  });
  const link = () => screen.getByRole("link", { name: "Installer l'application" });
  /** `true` : le lien suit son adresse ; `false` : la fenêtre du navigateur l'a remplacé */
  const click = (init = {}) => {
    let followed = true;
    const check = (e: Event) => {
      followed = !e.defaultPrevented;
      e.preventDefault(); // jsdom ne sait pas changer de page
    };
    document.addEventListener("click", check, { once: true, capture: false });
    fireEvent.click(link(), init);
    return followed;
  };

  it("sans proposition du navigateur (iPhone) : mène aux explications", () => {
    expect(link()).toHaveAttribute("href", "/infos/centre-aide#installer");
    expect(askToInstall(vi.fn())).toBe(false);
  });

  it("avec proposition : ouvre la fenêtre du navigateur, une seule fois", () => {
    const { event, prompt } = offer();
    expect(event.defaultPrevented).toBe(true);
    expect(click()).toBe(false);
    expect(onChosen).toHaveBeenCalledOnce(); // le menu du téléphone se ferme
    expect(prompt).toHaveBeenCalledOnce();
    expect(askToInstall(vi.fn())).toBe(false);
  });

  it("nouvel onglet (Ctrl) : la fenêtre ne s'ouvre pas", () => {
    const { prompt } = offer();
    click({ ctrlKey: true });
    expect(onChosen).not.toHaveBeenCalled();
    expect(prompt).not.toHaveBeenCalled();
  });

  it("application installée : la proposition est oubliée", () => {
    offer();
    window.dispatchEvent(new Event("appinstalled"));
    expect(askToInstall(vi.fn())).toBe(false);
  });

  it("refus du navigateur : les explications s'ouvrent", async () => {
    offer(vi.fn(() => Promise.reject(new Error("refus"))));
    expect(click()).toBe(false);
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/infos/centre-aide#installer"));
  });
});
