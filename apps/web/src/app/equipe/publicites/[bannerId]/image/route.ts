import { BANNER_LIMITS } from "@kemdia/contracts/constants";
import { forgetBanners } from "@/lib/banners";
import { staffErrorMessage, type StaffMessageCode } from "@/lib/staff/messages";
import { sessionToken, staffApi } from "@/lib/staff/staff";
import { relayUpload } from "@/lib/vendor/upload-relay";

/**
 * Image d'une publicité (S9-T07) : aperçu de l'équipe (brouillons compris, jamais gardé en cache) et envoi (corps = le
 * fichier). L'API vérifie le rôle et la double authentification à chaque fois.
 */
const HEADERS = {
  "x-content-type-options": "nosniff",
  "cache-control": "private, no-store",
  "cross-origin-resource-policy": "same-origin",
} as const;
type Context = { params: Promise<{ bannerId: string }> };

export async function GET(request: Request, { params }: Context): Promise<Response> {
  const { bannerId } = await params;
  const token = await sessionToken();
  const size = new URL(request.url).searchParams.get("taille") === "small" ? "small" : "large";
  const result = token
    ? await staffApi().bannerImage(token, bannerId, size)
    : ({ status: 404 } as const);
  if (result.status !== 200)
    return new Response("Image introuvable.", {
      status: result.status === 503 ? 503 : 404,
      headers: { ...HEADERS, "content-type": "text/plain; charset=utf-8" },
    });
  return new Response(result.bytes, {
    status: 200,
    headers: { ...HEADERS, "content-type": "image/webp" },
  });
}

export async function POST(request: Request, { params }: Context): Promise<Response> {
  const { bannerId } = await params;
  return relayUpload(
    request,
    async (token, bytes, type) => {
      const result = await staffApi().setBannerImage(token, bannerId, bytes, type);
      // Même en cas de délai dépassé : l'API a pu enregistrer
      forgetBanners();
      return result;
    },
    (code) =>
      code === "IMAGE_TROP_GRANDE"
        ? `Image trop lourde : ${BANNER_LIMITS.maxUploadBytes / 1024 / 1024} Mo au plus.`
        : staffErrorMessage(code as StaffMessageCode),
  );
}
