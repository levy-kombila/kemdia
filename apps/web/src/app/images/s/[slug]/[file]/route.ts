import { fetchWebp } from "@/lib/catalog/api-vendor-image";
import { catalogSource } from "@/lib/config/server-config";
import { UNKNOWN_VISITOR, clientIpHeaderName, visitorIp } from "@/lib/security/client-ip";
import { parseShopImage } from "@/lib/shop-images";

/**
 * Logo et couverture des boutiques (S9-T12, ADR-0075), même relais que les photos des vendeurs (ADR-0035) : l'API ne
 * sert qu'une image validée d'une boutique active ; cache de 60 s + 5 min ; rien d'autre qu'un WebP vérifié.
 */
const COMMON = { "x-content-type-options": "nosniff" } as const;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string; file: string }> },
): Promise<Response> {
  const { slug, file } = await params;
  const wanted = parseShopImage(slug, file);
  const ipHeader = clientIpHeaderName();
  const ip = ipHeader ? (visitorIp(request.headers, ipHeader) ?? UNKNOWN_VISITOR) : null;
  const result = wanted
    ? await fetchWebp(
        { ...catalogSource(), visitorIp: ip },
        `shop-images/${wanted.slug}/${wanted.kind}`,
        request.headers.get("if-none-match"),
      )
    : ({ status: 404 } as const);
  if (result.status === 404 || result.status === 503)
    return new Response("Image introuvable.", {
      status: result.status,
      headers: {
        ...COMMON,
        "cache-control": result.status === 404 ? "public, max-age=60" : "no-store",
        "content-type": "text/plain; charset=utf-8",
      },
    });
  const headers = {
    ...COMMON,
    "cache-control": "public, max-age=60, stale-while-revalidate=300",
    ...(result.etag ? { etag: result.etag } : {}),
  };
  return result.status === 304
    ? new Response(null, { status: 304, headers })
    : new Response(result.bytes, {
        status: 200,
        headers: { ...headers, "content-type": "image/webp" },
      });
}
