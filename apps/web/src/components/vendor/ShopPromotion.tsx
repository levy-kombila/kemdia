import { ShareButtons } from "@/components/product/ShareButtons";
import { shopUrl } from "@/lib/site";
import { qrDrawing } from "@/lib/staff/qr";

/**
 * « Faites connaître votre boutique » (S9-T11, ADR-0073) : l'adresse de SA page, à envoyer à ses clients (WhatsApp,
 * copie) ou à montrer en QR code au comptoir. Le QR code est dessiné par le serveur (aucun service extérieur).
 */
export function ShopPromotion({ name, slug }: { name: string; slug: string }) {
  const url = shopUrl(slug);
  // Marge de 4 modules, celle de la norme : il sera imprimé
  const qr = qrDrawing(`${url}?utm_source=qr&utm_medium=boutique`, 4);
  // Chiffres et lettres du tracé seulement : rien de saisi par le vendeur n'entre dans le fichier
  const file = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 ${qr.size} ${qr.size}" shape-rendering="crispEdges"><rect width="${qr.size}" height="${qr.size}" fill="#fff"/><path d="${qr.path}"/></svg>`;
  return (
    <section
      id="partager"
      aria-labelledby="partager-titre"
      className="flex scroll-mt-40 flex-col gap-5 rounded-xl bg-white p-5 sm:flex-row sm:items-center"
    >
      <div className="min-w-0 flex-1 space-y-3">
        <h2 id="partager-titre" className="text-lg font-extrabold">
          Faites connaître votre boutique
        </h2>
        <p className="text-ink-600 text-sm">
          Envoyez ce lien à vos clients : ils arrivent directement sur vos produits.
        </p>
        <p className="bg-ink-50 select-all break-all rounded-lg px-3 py-2 text-sm font-semibold">
          {url}
        </p>
        <div className="flex flex-wrap gap-2">
          <ShareButtons url={url} title={`Boutique ${name}`} />
        </div>
      </div>
      <figure className="shrink-0 text-center">
        <svg
          role="img"
          aria-label={`QR code de la boutique ${name}`}
          viewBox={`0 0 ${qr.size} ${qr.size}`}
          shapeRendering="crispEdges"
          className="border-ink-200 mx-auto size-44 rounded-lg border bg-white"
        >
          <rect width={qr.size} height={qr.size} fill="#ffffff" />
          <path d={qr.path} fill="#000000" />
        </svg>
        <figcaption className="text-ink-500 mt-2 max-w-44 text-xs">
          À imprimer pour votre comptoir et vos emballages.{" "}
          <a
            href={`data:image/svg+xml,${encodeURIComponent(file)}`}
            download={`qr-${slug}.svg`}
            className="text-brand-700 font-semibold underline"
          >
            Télécharger
          </a>
        </figcaption>
      </figure>
    </section>
  );
}
