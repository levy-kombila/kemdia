"use client";

import { SHOP_LIMITS } from "@kemdia/contracts/constants";
import { ExternalLink, LocateFixed } from "lucide-react";
import { useState } from "react";
import { Field } from "@/components/ui/Field";
import { formatPosition, inGabon, locate, LOCATE_MESSAGE, mapHref, parsePosition } from "@/lib/geo";

/** Au-delà, la position peut désigner la rue d'à côté : le vendeur est invité à réessayer dehors. */
const GOOD_ACCURACY_M = 50;

/**
 * Où trouver la boutique (S9-T21, ADR-0084) : point de repère et position GPS, facultatifs et PUBLICS (écrit en clair,
 * car certains vendent depuis chez eux). La position n'est lue qu'au clic, avec l'accord demandé par le navigateur, et
 * n'est enregistrée qu'avec le formulaire.
 */
export function ShopSpotFields({
  landmark,
  position,
  onChange,
  errors,
}: {
  landmark: string;
  position: string;
  onChange: (spot: { landmark?: string; position?: string }) => void;
  errors: { landmark?: string | undefined; position?: string | undefined };
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const current = parsePosition(position);

  const readPosition = async () => {
    setBusy(true);
    setMessage("");
    const found = await locate();
    setBusy(false);
    if (!found.ok) return setMessage(LOCATE_MESSAGE[found.reason]);
    if (!inGabon(found.position)) return setMessage("Cette position n'est pas au Gabon.");
    onChange({ position: formatPosition(found.position) });
    setMessage(
      found.accuracy > GOOD_ACCURACY_M
        ? `Position trouvée à ${found.accuracy} m près. Pour plus de précision, sortez et réessayez.`
        : `Position trouvée à ${found.accuracy} m près. Vérifiez-la sur la carte, puis enregistrez.`,
    );
  };

  return (
    <fieldset className="border-ink-200 space-y-4 rounded-xl border p-4">
      <legend className="px-1 font-semibold">Où trouver la boutique (facultatif)</legend>
      <p className="text-ink-700 text-sm">
        <strong>Visible de tout le monde</strong> sur votre page. Si vous vendez depuis chez vous,
        laissez ces champs vides. Changer de ville les vide aussi.
      </p>
      <Field
        label="Point de repère"
        name="landmark"
        maxLength={SHOP_LIMITS.landmarkMax}
        value={landmark}
        onChange={(e) => onChange({ landmark: e.target.value })}
        error={errors.landmark}
        placeholder="En face de la pharmacie, portail bleu"
      />
      <Field
        label="Position GPS"
        name="position"
        maxLength={60}
        value={position}
        onChange={(e) => {
          setMessage("");
          onChange({ position: e.target.value });
        }}
        error={errors.position}
        placeholder="0.39240, 9.45360"
        hint="Touchez le bouton quand vous êtes à la boutique, ou collez les coordonnées copiées dans Google Maps."
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={readPosition}
          disabled={busy}
          className="border-ink-200 hover:bg-ink-50 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold disabled:opacity-60"
        >
          <LocateFixed className="size-4" aria-hidden />
          {busy ? "Recherche…" : "Je suis à la boutique : prendre ma position"}
        </button>
        {current && (
          <a
            href={mapHref(current)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-700 inline-flex items-center gap-1 text-sm font-semibold underline"
          >
            Vérifier sur la carte <ExternalLink className="size-4" aria-hidden />
          </a>
        )}
      </div>
      <p role="status" className="text-ink-700 text-sm">
        {message}
      </p>
    </fieldset>
  );
}
