/** Attentes entre deux essais : un redémarrage du site (nouvelle version, réveil) dure de quelques secondes à une minute. */
export const RETRY_DELAYS_MS = [3_000, 10_000, 20_000] as const;

export type ImageReply = { ok: true } | { ok: false; message: string };

const isReply = (body: unknown): body is ImageReply =>
  typeof body === "object" && body !== null && typeof (body as ImageReply).ok === "boolean";

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Envoie l'image d'une publicité au relais du site (S9-T09, ADR-0071). Le relais répond toujours en JSON : une page
 * 502 ou plus vient de l'hébergeur, quand le site redémarre. On réessaie alors tout seul : une image REMPLACE la
 * précédente (au pire, une ligne de plus dans le journal d'audit). Un refus du relais (trop lourde, session finie…)
 * n'est jamais renvoyé. `null` : abandonné par `signal` (page quittée), plus rien à faire.
 */
export async function sendBannerImage(
  id: string,
  blob: Blob,
  {
    signal,
    onRetry,
    wait = pause,
  }: { signal: AbortSignal; onRetry?: () => void; wait?: (ms: number) => Promise<unknown> },
): Promise<ImageReply | null> {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(`/equipe/a-la-une/${id}/image`, {
      method: "POST",
      headers: { "content-type": blob.type || "application/octet-stream" },
      body: blob,
      signal,
    }).catch(() => null);
    const body: unknown = await response?.json().catch(() => null);
    if (signal.aborted) return null;
    if (isReply(body)) return body;

    // Réponse 200 illisible : coupée en route, l'image est sans doute enregistrée ; la renvoyer est sans danger
    const temporary = !response || response.ok || response.status >= 502;
    const delay = temporary ? RETRY_DELAYS_MS[attempt] : undefined;
    if (delay === undefined) {
      const cause =
        !response || response.ok
          ? "connexion coupée, ou envoi bloqué par une extension du navigateur"
          : `erreur ${response.status}`;
      return {
        ok: false,
        message: `Le site n'a pas pu recevoir l'image (${cause}). Attendez une minute, puis choisissez-la de nouveau.`,
      };
    }
    onRetry?.();
    await wait(delay);
    // Page quittée pendant l'attente : ne pas écraser une image envoyée depuis
    if (signal.aborted) return null;
  }
}
