"use client";

import {
  BANNER_LIMITS,
  BANNER_THEMES,
  BANNER_THEME_LABELS,
  type BannerTheme,
} from "@kemdia/contracts/constants";
import { unstable_isUnrecognizedActionError, unstable_rethrow, useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Field, FormAlert, SelectField, SubmitButton } from "@/components/ui/Field";
import type { BannerDraft } from "@/lib/banners/presets";
import { saveBannerAction } from "@/lib/staff/actions";

/** Site qui redémarre ou connexion coupée (S9-T09) : sans cela, la page d'erreur remplaçait le formulaire. */
const UNANSWERED =
  "Le site n'a pas répondu. Votre texte est toujours là : attendez une minute, puis réessayez.";
/** Page ouverte avant une mise en ligne : le nouveau site ne connaît plus son formulaire, réessayer ne sert à rien. */
const OUTDATED =
  "Le site vient d'être mis à jour. Copiez votre texte, rechargez la page, puis recommencez : rien n'a été enregistré.";
const CHECK_LIST =
  "Regardez d'abord dans un autre onglet si la publicité n'est pas déjà dans la liste.";

/**
 * Créer ou modifier une publicité (S9-T07). Une erreur garde tout ce qui a été saisi (envoi par `onSubmit` : React
 * viderait le formulaire après une action refusée).
 */
export function BannerForm({ id, draft }: { id?: string; draft: BannerDraft }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      setError(null);
      let failure: Awaited<ReturnType<typeof saveBannerAction>>;
      try {
        failure = await saveBannerAction(form);
      } catch (problem) {
        // La redirection d'une réussite passe aussi par ici : on la laisse à Next.js
        unstable_rethrow(problem);
        if (unstable_isUnrecognizedActionError(problem)) return setError(OUTDATED);
        return setError(id ? UNANSWERED : `${UNANSWERED} ${CHECK_LIST}`);
      }
      // Réussite : l'action redirige elle-même
      if (failure) setError(failure.message);
      if (failure?.signedOut) router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl bg-white p-5">
      {error && <FormAlert>{error}</FormAlert>}
      {id && <input type="hidden" name="bannerId" value={id} />}
      <SelectField label="Événement" name="theme" defaultValue={draft.theme}>
        {BANNER_THEMES.map((theme: BannerTheme) => (
          <option key={theme} value={theme}>
            {BANNER_THEME_LABELS[theme]}
          </option>
        ))}
      </SelectField>
      <Field
        label="Titre"
        name="title"
        required
        minLength={BANNER_LIMITS.titleMin}
        maxLength={BANNER_LIMITS.titleMax}
        defaultValue={draft.title}
        hint="35 caractères au plus pour être lu en entier sur téléphone. Avec une image, il est lu aux personnes qui ne la voient pas."
      />
      <Field
        label="Texte (facultatif)"
        name="subtitle"
        maxLength={BANNER_LIMITS.subtitleMax}
        defaultValue={draft.subtitle ?? ""}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Page ouverte au clic (facultatif)"
          name="link"
          maxLength={BANNER_LIMITS.linkMax}
          defaultValue={draft.link ?? ""}
          placeholder="/promotions"
          hint="Une page de Kemdia seulement."
        />
        <Field
          label="Texte du bouton (facultatif)"
          name="buttonLabel"
          maxLength={BANNER_LIMITS.buttonMax}
          defaultValue={draft.buttonLabel ?? ""}
          hint="Vide : « Découvrir ». Pas de bouton sur une image, elle est cliquable en entier."
        />
        <Field
          label="Premier jour (facultatif)"
          name="startsOn"
          type="date"
          defaultValue={draft.startsOn ?? ""}
        />
        <Field
          label="Dernier jour (facultatif)"
          name="endsOn"
          type="date"
          defaultValue={draft.endsOn ?? ""}
          hint="Elle disparaît toute seule après ce jour."
        />
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input
          type="checkbox"
          name="published"
          defaultChecked={draft.published}
          className="size-5"
        />
        Publier (décochée : brouillon, invisible sur le site)
      </label>
      <SubmitButton pending={pending}>{id ? "Enregistrer" : "Créer la publicité"}</SubmitButton>
    </form>
  );
}
