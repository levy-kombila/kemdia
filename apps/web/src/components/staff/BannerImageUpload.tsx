"use client";

import { BANNER_LIMITS } from "@kemdia/contracts/constants";
import { ImagePlus, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, type ChangeEvent } from "react";
import { FormAlert } from "@/components/ui/Field";
import { reduce } from "@/components/vendor/PhotoUploader";

/** Choisir l'image d'une publicité (S9-T07) : réduite dans le navigateur, puis envoyée au relais du site. */
export function BannerImageUpload({ id, replace }: { id: string; replace: boolean }) {
  const router = useRouter();
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "info" | "error"; text: string } | null>(null);

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy) return;
    setMessage(null);
    setBusy(true);
    const reduced = await reduce(file);
    if ("error" in reduced) {
      setBusy(false);
      return setMessage({ tone: "error", text: reduced.error });
    }
    const response = await fetch(`/equipe/publicites/${id}/image`, {
      method: "POST",
      headers: { "content-type": reduced.blob.type || "application/octet-stream" },
      body: reduced.blob,
    }).catch(() => null);
    const body = (await response?.json().catch(() => null)) as {
      ok: boolean;
      message?: string;
    } | null;
    setBusy(false);
    if (body?.ok) {
      setMessage({ tone: "info", text: "Image enregistrée." });
      router.refresh();
    } else
      setMessage({
        tone: "error",
        text: body?.message ?? "Service momentanément indisponible. Réessayez dans un instant.",
      });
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
        Idéal : 1600 × 930 pixels, en largeur. Au moins {BANNER_LIMITS.minWidth} ×{" "}
        {BANNER_LIMITS.minHeight}. JPEG, PNG ou WebP, 5 Mo au plus.
      </p>
    </div>
  );
}
