import { SHOP_CLOSURE_WAIT_DAYS } from "@kemdia/contracts/constants";
import type { ShopClosurePreview } from "@kemdia/contracts";
import { Check, Trash2, X } from "lucide-react";
import type { ReactNode } from "react";
import { formatDate, formatFCFA } from "@/lib/format";

/**
 * Formulaires de décision de l'équipe (S6-T05) : de simples formulaires HTML envoyés à une action serveur. Ils
 * fonctionnent sans JavaScript et n'ajoutent aucun code au navigateur. Les champs cachés (identifiant, version lue)
 * sont revérifiés par l'action ET par l'API.
 */

type Hidden = Record<string, string>;
type Action = (form: FormData) => Promise<never>;

function HiddenFields({ values }: { values: Hidden }) {
  return Object.entries(values).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ));
}

export function ApproveForm({
  action,
  hidden,
  children,
}: {
  action: Action;
  hidden: Hidden;
  children: ReactNode;
}) {
  return (
    <form action={action}>
      <HiddenFields values={{ ...hidden, decision: "approve" }} />
      <button
        type="submit"
        className="bg-forest-700 flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold text-white hover:opacity-90 sm:w-auto"
      >
        <Check className="size-5" aria-hidden /> {children}
      </button>
    </form>
  );
}

/**
 * Refus ou suspension : un motif est obligatoire (montré au vendeur). Replié par défaut, pour qu'un clic distrait ne
 * suffise pas.
 */
export function ReasonForm({
  action,
  hidden,
  decision,
  label,
  button,
  min,
  max,
}: {
  action: Action;
  hidden: Hidden;
  decision: "reject" | "suspend";
  label: string;
  button: string;
  min: number;
  max: number;
}) {
  return (
    <details className="border-ink-200 group rounded-xl border-2 bg-white">
      <summary className="text-brand-700 flex cursor-pointer items-center gap-2 px-5 py-3 font-semibold">
        <X className="size-5" aria-hidden /> {button}…
      </summary>
      <form action={action} className="space-y-3 px-5 pb-5">
        <HiddenFields values={{ ...hidden, decision }} />
        <label className="block">
          <span className="text-ink-800 mb-1.5 block text-sm font-semibold">{label}</span>
          <textarea
            name="reason"
            required
            minLength={min}
            maxLength={max}
            rows={3}
            className="border-ink-200 focus:border-brand-600 focus:ring-brand-100 w-full rounded-xl border bg-white px-4 py-3 text-base outline-none focus:ring-4"
          />
          <span className="text-ink-500 mt-1 block text-sm">
            {min} à {max} caractères. Le vendeur verra ce motif.
          </span>
        </label>
        <button
          type="submit"
          className="bg-brand-600 hover:bg-brand-700 rounded-full px-6 py-2.5 font-semibold text-white"
        >
          {button}
        </button>
      </form>
    </details>
  );
}

/** Suppression définitive (S9-T20) : repliée, et le nom exact doit être retapé (vérifié par l'API). */
export function DeleteForm({
  action,
  hidden,
  name,
  max,
  past,
}: {
  action: Action;
  hidden: Hidden;
  name: string;
  max: number;
  /** Ses commandes en chiffres (S9-T31) ; `null` : pas pu être lues, l'API vérifie de toute façon */
  past: ShopClosurePreview | null;
}) {
  return (
    <details className="border-ink-200 rounded-xl border-2 bg-white">
      <summary className="text-brand-700 flex cursor-pointer items-center gap-2 px-5 py-3 font-semibold">
        <Trash2 className="size-5" aria-hidden /> Supprimer définitivement…
      </summary>
      <form action={action} className="space-y-3 px-5 pb-5">
        <HiddenFields values={hidden} />
        <div className="text-ink-700 space-y-2 text-sm">
          <p>
            La boutique, ses offres, ses photos, son dossier de vérification et ses abonnés sont
            effacés. <strong>Impossible à annuler.</strong>
          </p>
          {past && (
            <p className="bg-ink-50 rounded-lg p-3">
              {past.orders === 0 ? (
                "Cette boutique n'a eu aucune commande."
              ) : (
                <>
                  Commandes : {past.orders}, dont {past.unfinished} à terminer ou à encaisser et{" "}
                  {past.delivered} livrée{past.delivered > 1 ? "s" : ""}.
                  {past.delivered > 0 && (
                    <>
                      {" "}
                      Articles livrés : <strong>{formatFCFA(past.deliveredAmount)}</strong>, avant
                      commission.
                    </>
                  )}
                  {past.lastDeliveredAt && (
                    <> Dernière livraison : {formatDate(past.lastDeliveredAt)}.</>
                  )}
                </>
              )}
            </p>
          )}
          <ul className="list-disc space-y-1 pl-5">
            <li>
              Ses commandes doivent être terminées et encaissées, et la dernière livraison dater de
              plus de {SHOP_CLOSURE_WAIT_DAYS} jours. Elles restent gardées pour la comptabilité.
            </li>
            <li>
              Son dossier de vérification disparaît, compte de versement compris : payez le vendeur
              avant.
            </li>
            <li>Un produit vendu aussi par une autre boutique reste en ligne, avec ses photos.</li>
            <li>
              Le vendeur n&apos;est prévenu que par l&apos;e-mail de suspension : attendez quelques
              minutes qu&apos;il soit parti.
            </li>
            <li>Retirez les publicités de l&apos;accueil qui mènent à cette boutique.</li>
          </ul>
        </div>
        <label className="block">
          <span className="text-ink-800 mb-1.5 block text-sm font-semibold">
            Pour confirmer, tapez le nom de la boutique : {name}
          </span>
          <input
            name="name"
            required
            maxLength={max}
            autoComplete="off"
            className="border-ink-200 focus:border-brand-600 focus:ring-brand-100 w-full rounded-xl border bg-white px-4 py-3 text-base outline-none focus:ring-4"
          />
        </label>
        {(!past || past.delivered > 0) && (
          <label className="text-ink-800 flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="settled"
              className="accent-brand-600 mt-0.5 size-5 shrink-0"
            />
            <span>
              {past ? "Je" : "Si la boutique a déjà vendu : je"} confirme que le vendeur a reçu tout
              ce que Kemdia lui doit.
            </span>
          </label>
        )}
        <button
          type="submit"
          className="bg-brand-600 hover:bg-brand-700 rounded-full px-6 py-2.5 font-semibold text-white"
        >
          Supprimer définitivement
        </button>
      </form>
    </details>
  );
}
