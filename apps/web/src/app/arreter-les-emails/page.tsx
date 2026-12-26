import type { Metadata } from "next";
import Link from "next/link";
import { FormAlert } from "@/components/ui/Field";
import { stopEmailsAction } from "@/lib/follows/actions";
import type { StopResult } from "@/lib/follows/unsubscribe";
import { first } from "@/lib/search-params";
import { isUuid } from "@/lib/vendor/images";

export const metadata: Metadata = {
  title: "Arrêter les e-mails de nouveautés",
  robots: { index: false },
  // Le jeton est dans l'adresse : jamais transmis à un autre site. « no-referrer » enverrait « Origin: null » avec le
  // formulaire sans JavaScript, refusé par la protection du site (relecture)
  referrer: "same-origin",
};

const RESULTS: Record<StopResult, string> = {
  arrete:
    "C'est fait : vous ne recevrez plus les nouveautés par e-mail. Vos boutiques restent suivies.",
  "lien-invalide": "Ce lien n'est plus valable. Vous pouvez changer ce choix dans votre compte.",
  indisponible: "Service momentanément indisponible. Rouvrez le lien de l'e-mail dans un instant.",
};

/** Lien « ne plus recevoir » d'un e-mail (S9-T17) : un bouton, car certaines messageries ouvrent les liens seules. */
export default async function StopEmailsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const token = first(params.jeton);
  const raw = first(params.resultat);
  const result =
    raw && Object.hasOwn(RESULTS, raw)
      ? (raw as StopResult)
      : token && isUuid(token)
        ? null
        : "lien-invalide";
  return (
    <div className="container-page py-10">
      <div className="mx-auto max-w-lg space-y-4 rounded-xl bg-white p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold">Arrêter les e-mails de nouveautés</h1>
        {result ? (
          <>
            <FormAlert tone={result === "arrete" ? "info" : "error"}>{RESULTS[result]}</FormAlert>
            <Link
              href="/compte/boutiques"
              className="text-brand-700 inline-block font-semibold underline"
            >
              Mes boutiques suivies
            </Link>
          </>
        ) : (
          <form action={stopEmailsAction} className="space-y-4">
            <p className="text-ink-700">
              Vous ne recevrez plus les nouveautés des boutiques que vous suivez. Les codes de
              connexion et les messages sur vos commandes continuent.
            </p>
            <input type="hidden" name="jeton" value={token} />
            <button
              type="submit"
              className="bg-brand-600 hover:bg-brand-700 rounded-full px-6 py-3 font-semibold text-white"
            >
              Ne plus recevoir ces e-mails
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
