import { SHOP_IMAGE_KINDS } from "@kemdia/contracts/constants";
import { sessionToken, staffApi } from "@/lib/staff/staff";

/** Logo ou couverture proposés, vus par l'équipe (S9-T12) : l'API vérifie le rôle à chaque image ; jamais en cache. */
const HEADERS = {
  "x-content-type-options": "nosniff",
  "cache-control": "private, no-store",
  "cross-origin-resource-policy": "same-origin",
} as const;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ shopId: string; kind: string }> },
): Promise<Response> {
  const { shopId, kind: raw } = await params;
  const kind = SHOP_IMAGE_KINDS.find((k) => k === raw);
  const token = await sessionToken();
  const result =
    kind && token ? await staffApi().shopImage(token, shopId, kind) : ({ status: 404 } as const);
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
