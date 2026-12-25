import { ImageResponse } from "next/og";
import { getShop, listProducts } from "@/lib/catalog";
import { ogFonts, previewResponse, publicImageAsPng } from "@/lib/og-image";
import { productCountLabel } from "@/lib/shops";

// Aperçu de la page d'une boutique partagée sur WhatsApp, Facebook… (S9-T11) : son nom, sa ville, 4 de ses produits
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Boutique sur Kemdia";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return previewResponse(`boutique/${slug}`, () => draw(slug));
}

async function draw(slug: string) {
  const shop = await getShop(slug);
  if (!shop) return null;
  // Panne de la liste : aperçu sans photo plutôt que lien sans image
  const list = await listProducts({ shop: shop.slug, pageSize: 4 }).catch(() => null);
  const products = list?.items ?? [];
  const photos = (
    await Promise.all(products.map((p) => publicImageAsPng(p.image ?? undefined, 240)))
  ).filter((p): p is string => p !== null);
  const { name } = shop;

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#d61f2c",
        padding: 56,
        gap: 40,
        color: "#fff",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              display: "flex",
              width: 60,
              height: 60,
              background: "#fff",
              color: "#d61f2c",
              borderRadius: 14,
              fontSize: 40,
              fontWeight: 800,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            K
          </div>
          <div style={{ display: "flex", fontSize: 44, fontWeight: 800 }}>Kemdia</div>
        </div>
        <div style={{ display: "flex", marginTop: 70, fontSize: 34, fontWeight: 600 }}>
          Boutique
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 8,
            fontSize: name.length > 24 ? 60 : 84,
            fontWeight: 800,
            lineHeight: 1.05,
          }}
        >
          {name}
        </div>
        <div style={{ display: "flex", marginTop: 24, fontSize: 32, fontWeight: 600 }}>
          {[shop.city, shop.productCount > 0 ? productCountLabel(shop.productCount) : null]
            .filter(Boolean)
            .join(" · ")}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: "auto",
            alignSelf: "flex-start",
            background: "#ffc629",
            color: "#14181e",
            borderRadius: 999,
            padding: "14px 28px",
            fontSize: 30,
            fontWeight: 800,
          }}
        >
          Voir la boutique
        </div>
      </div>
      {photos.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 18, width: 498 }}>
          {photos.map((src, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                width: 240,
                height: 240,
                background: "#fff",
                borderRadius: 24,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <img src={src} width={210} height={210} alt="" style={{ objectFit: "contain" }} />
            </div>
          ))}
        </div>
      )}
    </div>,
    { ...size, fonts: await ogFonts() },
  );
}
