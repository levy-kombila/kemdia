import type { BannerTheme } from "@kemdia/contracts/constants";
import { BadgePercent, Flag, Megaphone, PartyPopper, TreePine } from "lucide-react";
import Link from "next/link";
import { bannerImageSrc } from "@/lib/banners/banner-image";

export interface BannerView {
  id: string;
  title: string;
  subtitle: string | null;
  buttonLabel: string | null;
  link: string | null;
  theme: BannerTheme;
  imageVersion: string | null;
}

const THEMES: Record<BannerTheme, { slide: string; button: string; icon: typeof Flag }> = {
  christmas: {
    slide: "bg-forest-700 text-white",
    button: "bg-white text-forest-700 hover:bg-white/90",
    icon: TreePine,
  },
  new_year: {
    slide: "bg-ink-900 text-white",
    button: "bg-accent-400 text-ink-900 hover:bg-accent-300",
    icon: PartyPopper,
  },
  independence: {
    slide: "bg-forest-700 text-white",
    button: "bg-accent-400 text-ink-900 hover:bg-accent-300",
    icon: Flag,
  },
  sales: {
    slide: "bg-brand-600 text-white",
    button: "text-brand-700 bg-white hover:bg-white/90",
    icon: BadgePercent,
  },
  announcement: {
    slide: "bg-accent-400 text-ink-900",
    button: "bg-ink-900 hover:bg-ink-800 text-white",
    icon: Megaphone,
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
          sizes="(min-width: 1280px) 720px, 100vw"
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

  const { slide, button, icon: Icon } = THEMES[banner.theme];
  return (
    <div className={`${className} ${slide}`}>
      <div className="relative z-10 max-w-[75%] self-center sm:max-w-lg">
        <h2 className="line-clamp-3 text-xl font-extrabold leading-[1.05] sm:text-4xl xl:text-5xl">
          {banner.title}
        </h2>
        {banner.subtitle && (
          <p className="mt-2 line-clamp-2 text-sm sm:text-base">{banner.subtitle}</p>
        )}
        {banner.link && (
          <Link
            prefetch={false}
            href={banner.link}
            className={`mt-4 inline-flex h-10 items-center whitespace-nowrap rounded-full px-5 text-sm font-bold transition sm:mt-5 sm:h-12 sm:px-6 sm:text-base ${button}`}
          >
            {banner.buttonLabel ?? "Découvrir"}
          </Link>
        )}
      </div>
      <Icon
        aria-hidden
        strokeWidth={1.25}
        className="absolute -right-6 bottom-0 size-44 opacity-20 sm:right-6 sm:size-72"
      />
    </div>
  );
}
