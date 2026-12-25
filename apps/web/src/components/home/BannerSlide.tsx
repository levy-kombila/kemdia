import type { BannerTheme } from "@kemdia/contracts/constants";
import Link from "next/link";
import { bannerImageSrc } from "@/lib/banners/banner-image";
import { BannerDecor } from "./BannerDecor";

/**
 * Pleine largeur, au format 1600 × 500 sur TOUS les écrans (S9-T14) : une image à la bonne taille touche les quatre
 * bords, sur téléphone aussi. Les publicités sans image s'adaptent à cette hauteur.
 * `overflow-clip` et non `hidden` : le cadre grandit si le visiteur agrandit le texte, au lieu de le couper.
 */
export const WIDE_SLIDE = "relative flex aspect-[16/5] w-full overflow-clip";

export interface BannerView {
  id: string;
  title: string;
  subtitle: string | null;
  buttonLabel: string | null;
  link: string | null;
  theme: BannerTheme;
  imageVersion: string | null;
}

const THEMES: Record<BannerTheme, { slide: string; button: string }> = {
  christmas: {
    slide: "from-forest-700 to-ink-900 bg-linear-to-r text-white",
    button: "bg-white text-forest-700 hover:bg-white/90",
  },
  new_year: {
    slide: "bg-ink-900 text-white",
    button: "bg-accent-400 text-ink-900 hover:bg-accent-300",
  },
  independence: {
    slide: "bg-forest-700 text-white",
    button: "bg-accent-400 text-ink-900 hover:bg-accent-300",
  },
  sales: {
    slide: "bg-brand-600 text-white",
    button: "text-brand-700 bg-white hover:bg-white/90",
  },
  announcement: {
    slide: "bg-accent-400 text-ink-900",
    button: "bg-ink-900 hover:bg-ink-800 text-white",
  },
};

/**
 * Publicité gérée par l'équipe (S9-T07, ADR-0070).
 * - Avec image : l'image ENTIÈRE, jamais coupée (elle porte souvent du texte), sur un fond flou tiré d'elle-même ;
 *   toute la bannière est le lien.
 * - Sans image : titre, texte et bouton aux couleurs du thème.
 *
 * `imageBase` : aperçu de l'équipe (les brouillons ne sont pas publics).
 */
export function BannerSlide({
  banner,
  className,
  eager = false,
  imageBase,
}: {
  banner: BannerView;
  className: string;
  eager?: boolean;
  imageBase?: string;
}) {
  if (banner.imageVersion) {
    const src = (small: boolean) =>
      imageBase
        ? `${imageBase}?taille=${small ? "small" : "large"}&v=${banner.imageVersion}`
        : bannerImageSrc(banner.id, banner.imageVersion!, small);
    const loading = eager ? "eager" : "lazy";
    // Images déjà réencodées par l'API aux bonnes tailles : pas d'optimiseur (il les garderait 24 h, même retirées)
    const picture = (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src(true)}
          alt=""
          aria-hidden
          loading={loading}
          className="absolute inset-0 size-full scale-110 object-cover opacity-70 blur-xl"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src(false)}
          srcSet={`${src(true)} 800w, ${src(false)} 1600w`}
          sizes="(min-width: 1280px) 1216px, 100vw"
          alt={banner.title}
          loading={loading}
          fetchPriority={eager ? "high" : undefined}
          className="absolute inset-0 size-full object-contain"
        />
      </>
    );
    // Anneau du clavier dessiné À L'INTÉRIEUR, au-dessus des images : le carrousel couperait celui du site
    const box = `${className} bg-ink-900 after:pointer-events-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:ring-4 focus-visible:after:ring-inset focus-visible:after:ring-accent-400`;
    return banner.link ? (
      <Link prefetch={false} href={banner.link} className={box}>
        {picture}
      </Link>
    ) : (
      <div className={box}>{picture}</div>
    );
  }

  const { slide, button } = THEMES[banner.theme];
  return (
    <div className={`${className} @container px-5 pb-5 pt-1 sm:px-12 sm:pb-8 sm:pt-3 ${slide}`}>
      <BannerDecor theme={banner.theme} />
      <div className="relative z-10 max-w-[58%] self-center sm:max-w-[52%]">
        <h2 className="@min-[310px]:line-clamp-3 line-clamp-2 text-[clamp(1rem,4cqw,3rem)] font-extrabold leading-[1.05]">
          {banner.title}
        </h2>
        {banner.subtitle && (
          <p className="mt-2 line-clamp-2 text-sm max-md:hidden lg:text-xl">{banner.subtitle}</p>
        )}
        {banner.link && (
          <Link
            prefetch={false}
            href={banner.link}
            className={`mt-1 inline-flex h-7 items-center whitespace-nowrap rounded-full px-4 text-xs font-bold transition sm:mt-4 sm:h-10 sm:text-sm lg:mt-6 lg:h-12 lg:px-7 lg:text-base ${button}`}
          >
            {banner.buttonLabel ?? "Découvrir"}
          </Link>
        )}
      </div>
    </div>
  );
}
