"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { catalogSource } from "@/lib/config/server-config";
import { sessionToken } from "@/lib/orders/orders";
import { UNKNOWN_VISITOR, clientIpHeaderName, visitorIp } from "@/lib/security/client-ip";
import { vendorApi } from "@/lib/vendor/vendor";
import { followMessage, isShopSlug } from "./messages";
import { stopFollowEmails } from "./unsubscribe";

export type FollowState = { following: boolean; message: string | null; error: boolean };

const loginFor = (path: string) => `/connexion?retour=${encodeURIComponent(path)}`;

/** Suivre ou ne plus suivre une boutique ; sans session : connexion, puis retour sur la boutique. */
export async function followAction(previous: FollowState, form: FormData): Promise<FollowState> {
  const slug = form.get("slug");
  if (!isShopSlug(slug))
    return { ...previous, message: followMessage("BOUTIQUE_INTROUVABLE"), error: true };
  const token = await sessionToken();
  if (!token) redirect(loginFor(`/boutique/${slug}`));
  const follow = form.get("suivre") === "oui";
  const result = follow
    ? await vendorApi().followShop(token, slug)
    : await vendorApi().unfollowShop(token, slug);
  if (!result.ok) {
    if (result.code === "SESSION_INVALIDE") redirect(loginFor(`/boutique/${slug}`));
    return { ...previous, message: followMessage(result.code), error: true };
  }
  revalidatePath("/compte/boutiques");
  return {
    following: result.data.following,
    message: result.data.following
      ? result.data.emails
        ? "Vous suivez cette boutique. Ses nouveautés arrivent par e-mail, une fois par semaine au plus."
        : "Vous suivez cette boutique. Vos e-mails de nouveautés sont arrêtés : remettez-les en marche dans Mon compte, Mes boutiques suivies."
      : "Vous ne suivez plus cette boutique.",
    error: false,
  };
}

/** Recevoir ou non l'e-mail des nouveautés. */
export async function followEmailsAction(form: FormData): Promise<void> {
  const token = await sessionToken();
  if (!token) redirect(loginFor("/compte/boutiques"));
  const result = await vendorApi().setFollowEmails(token, form.get("emails") === "oui");
  if (!result.ok && result.code === "SESSION_INVALIDE") redirect(loginFor("/compte/boutiques"));
  redirect(`/compte/boutiques?${result.ok ? "ok=1" : "erreur=1"}`);
}

/** Bouton de la page ouverte par le lien d'un e-mail. */
export async function stopEmailsAction(form: FormData): Promise<void> {
  const name = clientIpHeaderName();
  const ip = name ? (visitorIp(await headers(), name) ?? UNKNOWN_VISITOR) : null;
  const result = await stopFollowEmails(form.get("jeton"), { ...catalogSource(), ip });
  // Le jeton quitte l'adresse
  redirect(`/arreter-les-emails?resultat=${result}`);
}
