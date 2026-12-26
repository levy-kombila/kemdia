import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VendorNoticeScheduler } from "./vendor-notice-emails.js";

const SECOND = 1000;
const HOUR = 3600 * SECOND;

describe("Réveil de la tâche des avis aux vendeurs (S9-T15)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setup() {
    const outbox = {
      next: null as Date | null,
      nextAt: vi.fn(() => Promise.resolve(outbox.next)),
      onAdded: (() => undefined) as (dueAt: Date) => void,
    };
    const sendPending = vi.fn(() => Promise.resolve(0));
    const task = new VendorNoticeScheduler({ sendPending }, outbox, { NODE_ENV: "production" });
    task.onApplicationBootstrap();
    return { outbox, sendPending, task };
  }

  it("un passage au démarrage, puis aucun tant que rien n'est écrit (la base peut dormir)", async () => {
    const { sendPending } = setup();
    await vi.advanceTimersByTimeAsync(15 * SECOND);
    expect(sendPending).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(24 * HOUR);
    expect(sendPending).toHaveBeenCalledTimes(1);
  });

  it("avis urgent : dans les secondes ; un avis plus tardif ne le retarde pas", async () => {
    const { outbox, sendPending } = setup();
    await vi.advanceTimersByTimeAsync(15 * SECOND);
    outbox.onAdded(new Date(Date.now() + 600 * SECOND));
    outbox.onAdded(new Date());
    outbox.next = new Date(Date.now() + 600 * SECOND);
    await vi.advanceTimersByTimeAsync(15 * SECOND);
    expect(sendPending).toHaveBeenCalledTimes(2);
    outbox.next = null;
    // L'avis suivant part à son heure
    await vi.advanceTimersByTimeAsync(610 * SECOND);
    expect(sendPending).toHaveBeenCalledTimes(3);
  });

  it("panne : nouveau passage une heure après ; arrêt de l'API : plus rien", async () => {
    const { sendPending, task } = setup();
    sendPending.mockImplementationOnce(() => Promise.reject(new Error("base injoignable")));
    await vi.advanceTimersByTimeAsync(15 * SECOND);
    await vi.advanceTimersByTimeAsync(HOUR);
    expect(sendPending).toHaveBeenCalledTimes(2);
    task.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(24 * HOUR);
    expect(sendPending).toHaveBeenCalledTimes(2);
  });
});
