"use client";

import { BANNER_LIMITS } from "@kemdia/contracts/constants";
import { ImagePlus, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { FormAlert } from "@/components/ui/Field";
import { reduce } from "@/components/vendor/PhotoUploader";
import { sendBannerImage } from "@/lib/banners/send-image";

/**
 * Choisir l'image d'une publicité (S9-T07) : réduite dans le navigateur, puis envoyée au relais du site, avec de
 * nouveaux essais si le site redémarre (S9-T09). `children` : « Retirer l'image », caché pendant un envoi, sinon
 * l'essai suivant la remettrait.
 */
export function BannerImageUpload({
  id,
  replace,
  children,
}: {
  id: string;
  replace: boolean;
  children?: ReactNode;
}) {
  const router = useRouter();
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "info" | "error"; text: string } | null>(null);

  // Page quittée : l'envoi et les essais suivants s'arrêtent
  const leaving = useRef<AbortController | null>(null);
  useEffect(() => () => leaving.current?.abort(), []);

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy) return;
    setMessage(null);
    setBusy(true);
    const { signal } = (leaving.current = new AbortController());
    const reduced = await reduce(file, {
      width: BANNER_LIMITS.minWidth,
      height: BANNER_LIMITS.minHeight,
    });
    if (signal.aborted) return;
    if ("error" in reduced) {
      setBusy(false);
      return setMessage({ tone: "error", text: reduced.error });
    }
    const result = await sendBannerImage(id, reduced.blob, {
      signal,
      onRetry: () =>
        setMessage({ tone: "info", text: "Le site ne répond pas : nouvel essai automatique…" }),
    });
    if (!result) return;
    setBusy(false);
    if (!result.ok) return setMessage({ tone: "error", text: result.message });
    setMessage({ tone: "info", text: "Image enregistrée." });
    router.refresh();
  };

  return (
    <div className="space-y-2">
      {message && <FormAlert tone={message.tone}>{message.text}</FormAlert>}
      <label
        htmlFor={inputId}
        className="bg-ink-900 hover:bg-ink-800 focus-within:ring-brand-100 inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white focus-within:ring-4"
      >
        {busy ? (
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
        ) : (
          <ImagePlus className="size-4" aria-hidden />
        )}
        {replace ? "Changer l'image" : "Ajouter une image"}
        <input
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={busy}
          onChange={(event) => void choose(event)}
        />
      </label>
      <p className="text-ink-500 text-sm">
        Idéal : 1600 × 500 pixels, elle remplit alors toute la bannière, sur ordinateur et sur
        téléphone. Un autre format laisse des bords flous. Au moins {BANNER_LIMITS.minWidth} ×{" "}
        {BANNER_LIMITS.minHeight}. JPEG, PNG ou WebP, 5 Mo au plus.
      </p>
      {!busy && children}
    </div>
  );
}
