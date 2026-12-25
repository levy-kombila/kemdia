import { BannerSlide, WIDE_SLIDE, type BannerView } from "./BannerSlide";
import { HeroCarousel } from "./HeroCarousel";

/** Publicités de l'équipe, en grand et sur toute la largeur, tout en haut de l'accueil (S9-T10, ADR-0072). */
export function TopBanners({ banners }: { banners: BannerView[] }) {
  if (banners.length === 0) return null;
  return (
    <HeroCarousel
      label="À la une"
      lowDots
      slides={banners.map((banner, i) => (
        <BannerSlide key={banner.id} banner={banner} className={WIDE_SLIDE} eager={i === 0} />
      ))}
      labels={banners.map((banner) => banner.title)}
    />
  );
}
