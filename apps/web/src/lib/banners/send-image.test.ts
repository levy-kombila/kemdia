import { afterEach, describe, expect, it, vi } from "vitest";
import { RETRY_DELAYS_MS, sendBannerImage } from "./send-image";

const blob = new Blob(["image"], { type: "image/jpeg" });
const badGateway = () => new Response("<html>Bad Gateway</html>", { status: 502 });
const { signal } = new AbortController();
const wait = () => vi.fn(async () => undefined);

function stubFetch(...replies: (() => Response)[]) {
  const mock = vi.fn(async () => replies[Math.min(mock.mock.calls.length, replies.length) - 1]!());
  vi.stubGlobal("fetch", mock);
  return mock;
}
afterEach(() => vi.unstubAllGlobals());

describe("envoi de l'image d'une publicité (S9-T09)", () => {
  it("site qui redémarre : réessaie tout seul, puis réussit", async () => {
    const fetchMock = stubFetch(badGateway, badGateway, () => Response.json({ ok: true }));
    const onRetry = vi.fn();
    const pause = wait();
    expect(await sendBannerImage("b1", blob, { signal, onRetry, wait: pause })).toEqual({
      ok: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(onRetry).toHaveBeenCalledTimes(2);
    expect(pause.mock.calls).toEqual([[RETRY_DELAYS_MS[0]], [RETRY_DELAYS_MS[1]]]);
  });

  it("site toujours absent : s'arrête et donne le code de l'erreur", async () => {
    const fetchMock = stubFetch(badGateway);
    const result = await sendBannerImage("b1", blob, { signal, wait: wait() });
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining("erreur 502") });
    expect(fetchMock).toHaveBeenCalledTimes(RETRY_DELAYS_MS.length + 1);
  });

  it("connexion coupée : dite telle quelle", async () => {
    stubFetch(() => {
      throw new TypeError("Failed to fetch");
    });
    const result = await sendBannerImage("b1", blob, { signal, wait: wait() });
    expect(result).toMatchObject({ message: expect.stringContaining("connexion coupée") });
  });

  it("refus du relais, même en 503 : message montré, jamais renvoyé", async () => {
    const refusal = { ok: false, message: "Image trop lourde : 5 Mo au plus." };
    const fetchMock = stubFetch(() => Response.json(refusal, { status: 503 }));
    expect(await sendBannerImage("b1", blob, { signal, wait: wait() })).toEqual(refusal);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refus sans JSON (403, 500) : pas de nouvel essai", async () => {
    const fetchMock = stubFetch(() => new Response("Requête refusée", { status: 403 }));
    const result = await sendBannerImage("b1", blob, { signal, wait: wait() });
    expect(result).toMatchObject({ message: expect.stringContaining("erreur 403") });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("page quittée pendant l'attente : plus aucun envoi, une image plus récente n'est pas écrasée", async () => {
    const fetchMock = stubFetch(badGateway);
    const leaving = new AbortController();
    const result = await sendBannerImage("b1", blob, {
      signal: leaving.signal,
      wait: async () => leaving.abort(),
    });
    expect(result).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
