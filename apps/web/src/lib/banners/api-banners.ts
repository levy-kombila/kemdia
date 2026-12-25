import "server-only";
import { BannerListSchema, INTERNAL_KEY_HEADER, type Banner } from "@kemdia/contracts";
import { log } from "@/lib/log";
import { readAtMost } from "@/lib/orders/api-orders";

export const BANNERS_TTL_MS = 60_000;
/** Première lecture : au-delà, l'accueil s'affiche avec ses bannières habituelles. */
export const FIRST_READ_WAIT_MS = 1_000;
/** Au-delà, une liste périmée n'est plus montrée telle quelle : on attend la relecture (relecture S9-T07). */
export const MAX_STALE_MS = 5 * 60_000;
const MAX_BYTES = 32_768;

export interface BannerSourceOptions {
  url: string;
  key: string;
  timeoutMs: number;
  fetch?: typeof fetch;
  now?: () => number;
}

/**
 * Publicités du moment (`GET /banners`, S9-T07, ADR-0070), même principe que le barème de livraison (ADR-0041) :
 * gardées 60 s, puis rendues tout de suite et relues en arrière-plan. Une panne ne bloque jamais l'accueil : on garde
 * les dernières connues, sinon aucune (les bannières habituelles s'affichent).
 */
export function createBannerSource(options: BannerSourceOptions) {
  const doFetch = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  let kept: { items: Banner[]; expires: number } | null = null;
  let inflight: Promise<Banner[]> | null = null;
  /** Change quand l'équipe enregistre : une lecture commencée avant ne remet pas l'ancienne liste en mémoire. */
  let generation = 0;

  async function load(): Promise<Banner[]> {
    const started = generation;
    let items = kept?.items ?? [];
    try {
      const response = await doFetch(`${options.url}/api/v1/banners`, {
        headers: { accept: "application/json", [INTERNAL_KEY_HEADER]: options.key },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(options.timeoutMs),
      });
      const bytes = response.ok ? await readAtMost(response, MAX_BYTES) : null;
      const body: unknown = bytes ? JSON.parse(new TextDecoder().decode(bytes)) : undefined;
      const parsed = BannerListSchema.safeParse(body);
      if (parsed.success) items = parsed.data.items;
      else log.error("publicités", `réponse refusée (statut ${response.status})`);
    } catch {
      log.error("publicités", "API injoignable ou réponse illisible");
    }
    if (started === generation) kept = { items, expires: now() + BANNERS_TTL_MS };
    return items;
  }

  function refresh(): Promise<Banner[]> {
    if (inflight) return inflight;
    const mine = load().finally(() => {
      if (inflight === mine) inflight = null;
    });
    inflight = mine;
    return mine;
  }

  async function read(): Promise<Banner[]> {
    const last = kept?.items ?? [];
    if (kept && kept.expires + MAX_STALE_MS > now()) {
      if (kept.expires <= now()) void refresh();
      return last;
    }
    const wait = new Promise<Banner[]>((resolve) => {
      setTimeout(() => resolve(last), FIRST_READ_WAIT_MS).unref?.();
    });
    return Promise.race([refresh(), wait]);
  }

  return {
    /** Sans celles finies depuis la dernière lecture : à minuit (Libreville, UTC+1), elles disparaissent aussitôt. */
    async current(): Promise<Banner[]> {
      const today = new Date(now() + 60 * 60_000).toISOString().slice(0, 10);
      return (await read()).filter((b) => !b.endsOn || b.endsOn >= today);
    },
    /** Après un changement de l'équipe : la prochaine page relit l'API. */
    forget(): void {
      generation += 1;
      kept = null;
      inflight = null;
    },
  };
}
