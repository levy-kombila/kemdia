"use client";

import { SHOP_IMAGE_LIMITS, type ShopImageKind } from "@kemdia/contracts/constants";
import type { ShopImages as Images } from "@kemdia/contracts";
import { ImagePlus, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, type ChangeEvent } from "react";
import { FormAlert } from "@/components/ui/Field";
import { removeShopImageAction } from "@/lib/vendor/actions";
import { reduce } from "./PhotoUploader";

const TEXT: Record<ShopImageKind, { title: string; hint: string; frame: string }> = {
  logo: {
    title: "Logo",
    hint: "Carré, idéal 400 × 400 pixels (200 × 200 au moins).",
    frame: "size-28 rounded-2xl object-contain",
  },
  cover: {
    title: "Photo de couverture",
    hint: "En largeur, idéal 1600 × 400 pixels (800 × 200 au moins). Le haut et le bas peuvent être coupés.",
    frame: "aspect-[4/1] w-full rounded-xl object-cover",
  },
};

/** Logo et couverture de « Ma boutique » (S9-T12, ADR-0075) : publics une fois acceptés par l'équipe Kemdia. */
export function ShopImages({ images }: { images: Images }) {
  return (
    <section aria-labelledby="images-titre" className="space-y-5 rounded-xl bg-white p-5">
      <div>
        <h2 id="images-titre" className="text-lg font-extrabold">
          Logo et photo de couverture
        </h2>
        <p className="text-ink-600 text-sm">
          L&apos;équipe Kemdia regarde chaque image avant de la publier. L&apos;ancienne reste en
          ligne en attendant.
        </p>
      </div>
      <ShopImage kind="logo" image={images.logo} />
      <ShopImage kind="cover" image={images.cover} />
    </section>
  );
}

function ShopImage({ kind, image }: { kind: ShopImageKind; image: Images[ShopImageKind] }) {
  const router = useRouter();
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const { title, hint, frame } = TEXT[kind];
  const { version, draft } = image;
  const src = (state: "live" | "draft", v: string) =>
    `/vendeur/boutique/image/${kind}?etat=${state}&v=${v}`;

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy) return;
    setBusy(true);
    setProblem(null);
    setStatus("Envoi de l'image…");
    const { minWidth, minHeight } = SHOP_IMAGE_LIMITS[kind];
    const reduced = await reduce(file, { width: minWidth, height: minHeight });
    if ("error" in reduced) {
      setBusy(false);
      setStatus("");
      return setProblem(reduced.error);
    }
    const response = await fetch(`/vendeur/boutique/image/${kind}`, {
      method: "POST",
      headers: { "content-type": reduced.blob.type || "application/octet-stream" },
      body: reduced.blob,
    }).catch(() => null);
    const body = (await response?.json().catch(() => null)) as {
      ok: boolean;
      message?: string;
    } | null;
    setBusy(false);
    setStatus(body?.ok ? "Image reçue." : "");
    if (body?.ok) router.refresh();
    else setProblem(body?.message ?? "Le site ne répond pas. Réessayez dans une minute.");
  };

  return (
    <div className="space-y-2">
      <h3 className="font-bold">{title}</h3>
      {version && (
        <figure className="space-y-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src("live", version)}
            alt={`${title} en ligne`}
            className={`border-ink-100 border bg-white ${frame}`}
          />
          <figcaption className="text-forest-700 text-sm font-semibold">En ligne</figcaption>
        </figure>
      )}
      {draft && (
        <figure className="space-y-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src("draft", draft.version)}
            alt={`${title} envoyé à l'équipe`}
            className={`border-ink-100 border bg-white ${frame}`}
          />
          <figcaption className="text-sm font-semibold">
            {draft.reason
              ? `Refusé : ${draft.reason}`
              : "En attente : l'équipe Kemdia doit l'accepter."}
          </figcaption>
        </figure>
      )}
      <p role="status" className="text-sm font-semibold">
        {status}
      </p>
      {problem && <FormAlert>{problem}</FormAlert>}
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor={inputId}
          className="bg-ink-900 hover:bg-ink-800 focus-within:ring-brand-100 inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white focus-within:ring-4"
        >
          {busy ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
          ) : (
            <ImagePlus className="size-4" aria-hidden />
          )}
          {version || draft ? "Changer" : "Ajouter"}
          <span className="sr-only"> : {title}</span>
          <input
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={busy}
            onChange={(event) => void choose(event)}
          />
        </label>
        {!busy && (version || draft) && (
          <form action={removeShopImageAction}>
            <input type="hidden" name="kind" value={kind} />
            <button
              type="submit"
              className="border-ink-300 hover:bg-ink-50 rounded-full border bg-white px-4 py-2 text-sm font-semibold"
            >
              Retirer<span className="sr-only"> : {title}</span>
            </button>
          </form>
        )}
      </div>
      <p className="text-ink-500 text-sm">{hint}</p>
    </div>
  );
}
