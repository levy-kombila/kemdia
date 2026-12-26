"use client";

import { Bell, BellRing, LoaderCircle } from "lucide-react";
import { useActionState } from "react";
import { followAction } from "@/lib/follows/actions";

/** « Suivre cette boutique » (S9-T17) : vrai formulaire, il marche aussi avant le chargement du JavaScript. */
export function FollowButton({
  slug,
  shopName,
  following,
}: {
  slug: string;
  shopName: string;
  following: boolean;
}) {
  const [state, action, pending] = useActionState(followAction, {
    following,
    message: null,
    error: false,
  });
  const Icon = pending ? LoaderCircle : state.following ? BellRing : Bell;
  return (
    <form action={action} className="contents">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="suivre" value={state.following ? "non" : "oui"} />
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold ${
          state.following
            ? "border-ink-200 hover:border-ink-900 border bg-white"
            : "bg-brand-600 hover:bg-brand-700 text-white"
        }`}
      >
        <Icon className={`size-5 ${pending ? "animate-spin" : ""}`} aria-hidden />
        {state.following ? "Ne plus suivre" : "Suivre"}
        <span className="sr-only"> la boutique {shopName}</span>
      </button>
      <p
        role="status"
        className={`w-full text-sm ${state.error ? "text-brand-700 font-semibold" : "text-ink-500"}`}
      >
        {state.message}
      </p>
    </form>
  );
}
