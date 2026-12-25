import { parseBannerImageFile } from "@/lib/banners/banner-image";
import { fetchVendorImage } from "@/lib/catalog/api-vendor-image";
import { catalogSource } from "@/lib/config/server-config";
import { UNKNOWN_VISITOR, clientIpHeaderName, visitorIp } from "@/lib/security/client-ip";

/**
 * Images des publicités de l'accueil (S9-T07, ADR-0070), même relais que les photos des vendeurs (ADR-0035) : l'API ne
 * sert que les publicités en ligne ; cache de 60 s + 5 min pendant la mise à jour ; rien d'autre qu'un WebP vérifié.
 */
const COMMON = { "x-content-type-options": "nosniff" } as const;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ file: string }> },
): Promise<Response> {
  const wanted = parseBannerImageFile((await params).file);
  const ipHeader = clientIpHeaderName();
  const ip = ipHeader ? (visitorIp(request.headers, ipHeader) ?? UNKNOWN_VISITOR) : null;
  const result = wanted
    ? await fetchVendorImage(
        { ...catalogSource(), visitorIp: ip },
        wanted.id,
        wanted.size,
        request.headers.get("if-none-match"),
        "banners",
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
