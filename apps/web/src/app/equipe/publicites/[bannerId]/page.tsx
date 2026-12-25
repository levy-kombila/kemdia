import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BANNER_STATE_LABELS } from "@kemdia/contracts/constants";
import { BannerSlide } from "@/components/home/BannerSlide";
import { BannerForm } from "@/components/staff/BannerForm";
import { BannerImageUpload } from "@/components/staff/BannerImageUpload";
import { StaffShell } from "@/components/staff/StaffShell";
import { FormAlert } from "@/components/ui/Field";
import { first } from "@/lib/search-params";
import { removeBannerAction, removeBannerImageAction } from "@/lib/staff/actions";
import { staffErrorFromParam, staffErrorMessage, staffNotice } from "@/lib/staff/messages";
import { requireVerifiedStaff, staffApi } from "@/lib/staff/staff";
import { isUuid } from "@/lib/vendor/images";

export const metadata: Metadata = { title: "Publicité" };

const quietButton =
  "border-ink-300 hover:bg-ink-50 rounded-full border bg-white px-4 py-2 text-sm font-semibold";

/** Une publicité (S9-T07) : aperçu, image, texte et dates, suppression. */
export default async function BannerPage({
  params,
  searchParams,
}: {
  params: Promise<{ bannerId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const bannerId = (await params).bannerId.toLowerCase();
  if (!isUuid(bannerId)) notFound();
  const query = await searchParams;
  const page = `/equipe/publicites/${bannerId}`;
  const { account, token } = await requireVerifiedStaff(page, "catalog");
  const list = await staffApi().banners(token);
  const banner = list.ok ? list.data.items.find((b) => b.id === bannerId) : undefined;
  if (list.ok && !banner) notFound();
  const formKey = banner && JSON.stringify({ ...banner, imageVersion: null, updatedAt: null });

  return (
    <StaffShell
      section="publicites"
      roles={account.roles}
      title={banner?.title ?? "Publicité"}
      crumbs={[
        { label: "Publicités", href: "/equipe/publicites" },
        { label: banner?.title ?? "Publicité" },
      ]}
      notice={staffNotice(first(query.ok))}
      error={staffErrorFromParam(first(query.erreur))}
    >
      {!list.ok && <FormAlert>{staffErrorMessage(list.code)}</FormAlert>}
      {banner && (
        <>
          <section aria-label="Aperçu" className="space-y-3">
            <p className="text-sm font-semibold">
              Aperçu ({BANNER_STATE_LABELS[banner.state].toLowerCase()})
            </p>
            <BannerSlide
              banner={banner}
              eager
              imageBase={`${page}/image`}
              className="relative flex h-64 max-w-3xl overflow-hidden rounded-xl px-5 py-6 sm:h-[26.5rem] sm:px-10"
            />
            <BannerImageUpload id={banner.id} replace={banner.imageVersion !== null}>
              {banner.imageVersion && (
                <form action={removeBannerImageAction}>
                  <input type="hidden" name="bannerId" value={banner.id} />
                  <button type="submit" className={quietButton}>
                    Retirer l&apos;image
                  </button>
                </form>
              )}
            </BannerImageUpload>
          </section>
          {/* Clé sans l'image : en ajouter une n'efface pas un texte pas encore enregistré */}
          <BannerForm key={formKey} id={banner.id} draft={banner} />
          <details className="rounded-xl bg-white p-5">
            <summary className="cursor-pointer text-sm font-semibold">
              Supprimer cette publicité
            </summary>
            <form action={removeBannerAction} className="mt-3 space-y-3">
              <p className="text-ink-600 text-sm">
                Elle disparaît du site avec son image. Pour la garder, décochez plutôt « Publier ».
              </p>
              <input type="hidden" name="bannerId" value={banner.id} />
              <button type="submit" className={quietButton}>
                Supprimer définitivement
              </button>
            </form>
          </details>
        </>
      )}
    </StaffShell>
  );
}
