import { describe, expect, it } from "vitest";
import { postJson } from "./http-mail.js";

const send = (fetchImpl: () => Promise<Response>) =>
  postJson(fetchImpl, "Brevo", "https://exemple.ga", {}, {}, [201]);

describe("Échec d'un envoi (S9-T17)", () => {
  it.each([
    [400, "refused"],
    [401, "down"],
    [402, "down"],
    [429, "down"],
    [500, "down"],
  ])("réponse %i : %s", async (status, kind) => {
    await expect(send(() => Promise.resolve(new Response(null, { status })))).rejects.toMatchObject(
      { kind },
    );
  });
  it("délai dépassé : peut-être parti ; injoignable : non", async () => {
    const timeout = new DOMException("trop long", "TimeoutError");
    await expect(send(() => Promise.reject(timeout))).rejects.toMatchObject({ kind: "unknown" });
    await expect(send(() => Promise.reject(new TypeError("réseau")))).rejects.toMatchObject({
      kind: "down",
    });
  });
});
