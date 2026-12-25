import { SHOP_IMAGE_KINDS, SHOP_IMAGE_LIMITS } from "@kemdia/contracts/constants";
import { vendorErrorMessage, type VendorMessageCode } from "@/lib/vendor/messages";
import { relayUpload } from "@/lib/vendor/upload-relay";
import { sessionToken, vendorApi } from "@/lib/vendor/vendor";

/**
 * Logo ou couverture de SA boutique (S9-T12, ADR-0075) : aperçu (`?etat=live|draft`, jamais gardé en cache) et envoi
 * (corps = le fichier). L'API vérifie la session et la boutique à chaque fois.
 */
const HEADERS = {
  "x-content-type-options": "nosniff",
  "cache-control": "private, no-store",
  "cross-origin-resource-policy": "same-origin",
} as const;
type Context = { params: Promise<{ kind: string }> };
const kindOf = async ({ params }: Context) => {
  const { kind } = await params;
  return SHOP_IMAGE_KINDS.find((k) => k === kind);
};

export async function GET(request: Request, context: Context): Promise<Response> {
  const kind = await kindOf(context);
  const token = await sessionToken();
  const slot = new URL(request.url).searchParams.get("etat") === "live" ? "live" : "draft";
  const result =
    kind && token ? await vendorApi().shopImage(token, kind, slot) : ({ status: 404 } as const);
  return result.status === 200
    ? new Response(result.bytes, {
        status: 200,
        headers: { ...HEADERS, "content-type": "image/webp" },
      })
    : new Response("Image introuvable.", {
        status: result.status,
        headers: { ...HEADERS, "content-type": "text/plain; charset=utf-8" },
      });
}

export async function POST(request: Request, context: Context): Promise<Response> {
  const kind = await kindOf(context);
  if (!kind)
    return Response.json(
      { ok: false, message: vendorErrorMessage("IMAGE_BOUTIQUE_INTROUVABLE") },
      { status: 404, headers: { "cache-control": "no-store" } },
    );
  const { minWidth, minHeight } = SHOP_IMAGE_LIMITS[kind];
  return relayUpload(
    request,
    (token, bytes, type) => vendorApi().proposeShopImage(token, kind, bytes, type),
    (code) =>
      code === "IMAGE_TROP_PETITE"
        ? `Image trop petite : ${minWidth} × ${minHeight} pixels au moins.`
        : vendorErrorMessage(code as VendorMessageCode),
  );
}
