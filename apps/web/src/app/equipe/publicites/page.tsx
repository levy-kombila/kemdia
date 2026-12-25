import type { Metadata } from "next";
import Link from "next/link";
import {
  BANNER_LIMITS,
  BANNER_STATE_LABELS,
  BANNER_THEMES,
  BANNER_THEME_LABELS,
  type BannerState,
  type BannerTheme,
} from "@kemdia/contracts/constants";
import { BannerForm } from "@/components/staff/BannerForm";
import { StaffShell } from "@/components/staff/StaffShell";
import { FormAlert } from "@/components/ui/Field";
import { draftFor } from "@/lib/banners/presets";
import { first } from "@/lib/search-params";
import { staffErrorFromParam, staffErrorMessage, staffNotice } from "@/lib/staff/messages";
import { requireVerifiedStaff, staffApi } from "@/lib/staff/staff";

export const metadata: Metadata = { title: "Publicités" };

const STATE_CLASS: Record<BannerState, string> = {
  draft: "bg-ink-100 text-ink-800",
  scheduled: "bg-accent-400 text-ink-900",
  live: "bg-forest-600 text-white",
  ended: "bg-ink-100 text-ink-800",
};
const day = (value: string) => value.split("-").reverse().join("/");
function period(startsOn: string | null, endsOn: string | null): string {
  if (startsOn && endsOn) return `du ${day(startsOn)} au ${day(endsOn)}`;
  if (startsOn) return `à partir du ${day(startsOn)}`;
  return endsOn ? `jusqu'au ${day(endsOn)}` : "sans date de fin";
}

/** Publicités de l'accueil (S9-T07, ADR-0070), équipe Catalogue : liste, modèles d'événements et création. */
export default async function BannersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { account, token } = await requireVerifiedStaff("/equipe/publicites", "catalog");
  const list = await staffApi().banners(token);
  const wanted = first(params.modele);
  const model = BANNER_THEMES.find((theme: BannerTheme) => theme === wanted);

  return (
    <StaffShell
      section="publicites"
      roles={account.roles}
      title="Publicités"
      crumbs={[{ label: "Publicités" }]}
      notice={staffNotice(first(params.ok))}
      error={staffErrorFromParam(first(params.erreur))}
    >
      <p className="text-ink-600 text-sm">
        Elles passent en premier dans le carrousel de l&apos;accueil, les plus récentes d&apos;abord
        ({BANNER_LIMITS.maxVisible} au plus). Les bannières habituelles de Kemdia complètent
        jusqu&apos;à 4.
      </p>
      {!list.ok ? (
        <FormAlert>{staffErrorMessage(list.code)}</FormAlert>
      ) : list.data.items.length === 0 ? (
        <p className="text-ink-500 rounded-xl bg-white p-5 text-sm">
          Aucune publicité pour l&apos;instant.
        </p>
      ) : (
        <ul className="space-y-2">
          {list.data.items.map((banner) => (
            <li key={banner.id}>
              <Link
                href={`/equipe/publicites/${banner.id}`}
                className="hover:bg-ink-50 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-white p-4"
              >
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${STATE_CLASS[banner.state]}`}
                >
                  {BANNER_STATE_LABELS[banner.state]}
                </span>
                <span className="font-semibold">{banner.title}</span>
                <span className="text-ink-500 text-sm">
                  {BANNER_THEME_LABELS[banner.theme]}, {period(banner.startsOn, banner.endsOn)}
                  {banner.imageVersion ? ", avec image" : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="nouvelle" className="space-y-3 pt-2">
        <h2 id="nouvelle" className="text-xl font-bold">
          Nouvelle publicité
        </h2>
        <p className="text-ink-600 text-sm">
          Choisissez un événement : le texte et les dates se remplissent, vous changez ce que vous
          voulez. L&apos;image s&apos;ajoute à l&apos;étape suivante.
        </p>
        <nav aria-label="Modèles d'événements" className="flex flex-wrap gap-2">
          {BANNER_THEMES.map((theme: BannerTheme) => (
            <Link
              key={theme}
              href={`/equipe/publicites?modele=${theme}#nouvelle`}
              aria-current={theme === model ? "true" : undefined}
              className={
                theme === model
                  ? "bg-ink-900 rounded-full px-4 py-1.5 text-sm font-semibold text-white"
                  : "border-ink-300 rounded-full border bg-white px-4 py-1.5 text-sm font-semibold"
              }
            >
              {BANNER_THEME_LABELS[theme]}
            </Link>
          ))}
        </nav>
        {model && <BannerForm key={model} draft={draftFor(model)} />}
      </section>
    </StaffShell>
  );
}
