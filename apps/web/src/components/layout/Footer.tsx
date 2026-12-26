import {
  BadgeCheck,
  Clock,
  Lock,
  Mail,
  PackageCheck,
  Phone,
  RotateCcw,
  Smartphone,
  Star,
  Store,
  Truck,
} from "lucide-react";
import { ALL_SHOPS_HREF } from "@/lib/shops";
import Link from "next/link";
import { ReportProblemLink } from "@/components/feedback/ReportProblemLink";
import { InstallAppLink } from "@/components/layout/InstallAppLink";
import { HydrateWhenVisible } from "@/components/ui/HydrateWhenVisible";
import { Logo } from "@/components/ui/Logo";
import { salesOpen } from "@/lib/sales";
import { INFO_PAGES, SITE, siteDescription, type InfoSlug } from "@/lib/site";

const COLUMNS: { title: string; links: InfoSlug[] }[] = [
  { title: "À propos", links: ["a-propos", "contact"] },
  { title: "Service client", links: ["centre-aide", "livraison", "paiement"] },
  { title: "Informations légales", links: ["mentions-legales", "confidentialite", "cgv"] },
];

const BADGES = [
  { icon: Lock, text: "Paiement sécurisé" },
  { icon: Truck, text: "Livraison 24/48 h à Libreville" },
  { icon: RotateCcw, text: "Retours sous 14 jours" },
  { icon: Star, text: "Avis clients vérifiés" },
];

/** Vitrine (S9-T05) : ni paiement, ni livraison, ni retour promis. */
const SHOWCASE_BADGES = [
  { icon: BadgeCheck, text: "Produits vérifiés par Kemdia" },
  { icon: Store, text: "Vendeurs du Gabon" },
  { icon: Star, text: "Avis clients vérifiés" },
  { icon: Clock, text: "Commande bientôt disponible" },
];

export function Footer() {
  const open = salesOpen();
  const badges = open ? BADGES : SHOWCASE_BADGES;
  return (
    // Hors écran à l'ouverture de toutes les pages : mise en page calculée à l'approche (S3-T08). Hauteur réservée
    // au moins égale à celle du pied de page sur mobile (78rem à 320 px, avec le lien « Installer l'application », S9-T18) :
    // sinon sa dernière ligne déborde de la place réservée et paraît sans fond (contraste refusé par axe)
    <footer className="bg-ink-900 mt-16 text-white/70 [contain-intrinsic-size:auto_78rem] [content-visibility:auto]">
      {/* Rendu interactif à l'approche seulement (S8-T04, ADR-0059) : ses 11 liens ne sont pas hydratés à
          l'ouverture de la page, où le pied est hors écran ; avant cela, ses liens restent de simples liens */}
      <HydrateWhenVisible>
        <div className="border-b border-white/10">
          <div className="container-page grid grid-cols-2 gap-4 py-6 md:grid-cols-4">
            {badges.map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/5">
                  <Icon className="text-accent-400 size-5" aria-hidden />
                </span>
                {text}
              </div>
            ))}
          </div>
        </div>

        <div className="container-page grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Logo inverted />
            <p className="mt-4 max-w-sm text-sm leading-6">{siteDescription()}</p>
            <ul className="mt-5 space-y-2 text-sm">
              <li>
                <a
                  href={`tel:${SITE.supportPhone.replaceAll(" ", "")}`}
                  className="flex items-center gap-2 hover:text-white"
                >
                  <Phone className="text-brand-500 size-4" aria-hidden /> {SITE.supportPhone}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="text-brand-500 size-4" aria-hidden /> {SITE.supportEmail}
              </li>
              {/* Bêta (S8-T02) : bouton visible sur toutes les pages. Fond opaque : le contraste ne dépend pas de ce qu'il y
                a derrière (pied de page hors écran sur mobile, vu par axe) */}
              <li>
                <ReportProblemLink className="text-ink-900 hover:bg-ink-100 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 font-semibold" />
              </li>
              <li>
                <InstallAppLink className="inline-flex items-center gap-2 py-1.5 hover:text-white" />
              </li>
            </ul>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h2 className="font-display mb-4 text-base font-bold text-white">{col.title}</h2>
              <ul className="space-y-2.5 text-sm">
                {col.links.map((slug) => (
                  <li key={slug}>
                    <Link href={`/infos/${slug}`} className="hover:text-white">
                      {INFO_PAGES[slug]}
                    </Link>
                  </li>
                ))}
                {col.title === "À propos" && (
                  <>
                    <li>
                      <Link prefetch={false} href={ALL_SHOPS_HREF} className="hover:text-white">
                        Toutes les boutiques
                      </Link>
                    </li>
                    <li>
                      <Link href="/vendre" className="hover:text-white">
                        Vendre sur Kemdia
                      </Link>
                    </li>
                  </>
                )}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-white/10">
          <div className="container-page flex flex-col items-center justify-between gap-4 py-6 text-xs md:flex-row">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1">
                {open ? "Moyens de paiement :" : "Bientôt disponibles :"}
              </span>
              {[
                { icon: Smartphone, label: "Airtel Money" },
                { icon: Smartphone, label: "Moov Money" },
                { icon: PackageCheck, label: "Paiement à la livraison" },
              ].map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="flex items-center gap-1 rounded-md bg-white/5 px-2 py-1"
                >
                  <Icon className="size-3.5" aria-hidden /> {label}
                </span>
              ))}
            </div>
            <p className="flex items-center gap-2">
              <span aria-hidden className="flex h-3 w-5 flex-col overflow-hidden rounded-[2px]">
                <span className="bg-gabon-green flex-1" />
                <span className="bg-gabon-yellow flex-1" />
                <span className="bg-gabon-blue flex-1" />
              </span>
              © {new Date().getFullYear()} {SITE.name}. Tous droits réservés.
            </p>
          </div>
        </div>
      </HydrateWhenVisible>
    </footer>
  );
}
