import "server-only";
import { CLIENT_IP_HEADER, INTERNAL_KEY_HEADER } from "@kemdia/contracts";
import { log } from "@/lib/log";
import { isUuid } from "@/lib/vendor/images";

export type StopResult = "arrete" | "lien-invalide" | "indisponible";

/** Arrêt des e-mails par le lien reçu (S9-T17) : sans session, le jeton ne permet que cela. */
export async function stopFollowEmails(
  token: unknown,
  options: { url: string; key: string; timeoutMs: number; ip: string | null; fetch?: typeof fetch },
): Promise<StopResult> {
  if (typeof token !== "string" || !isUuid(token)) return "lien-invalide";
  try {
    const response = await (options.fetch ?? fetch)(
      `${options.url}/api/v1/shop-follows/unsubscribe`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          [INTERNAL_KEY_HEADER]: options.key,
          ...(options.ip ? { [CLIENT_IP_HEADER]: options.ip } : {}),
        },
        body: JSON.stringify({ token: token.toLowerCase() }),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(options.timeoutMs),
      },
    );
    await response.body?.cancel().catch(() => undefined);
    if (response.status === 204) return "arrete";
    if (response.status === 404 || response.status === 400) return "lien-invalide";
    log.error("boutiques suivies", `arrêt des e-mails : statut ${response.status}`);
  } catch {
    log.error("boutiques suivies", "arrêt des e-mails : API injoignable ou délai dépassé");
  }
  return "indisponible";
}
