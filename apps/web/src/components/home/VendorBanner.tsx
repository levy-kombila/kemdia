import { ChevronRight, Store } from "lucide-react";
import Link from "next/link";

/**
 * Devenir vendeur, sur téléphone, tablette et petit ordinateur (S9-T06). L'encart vert de la bannière
 * (`HeroAccountPanel`) ne s'affiche qu'à partir de `xl` : en dessous, il ne restait qu'un lien en bas de page (et une diapositive en vitrine).
 */
export function VendorBanner({ vendor }: { vendor: boolean }) {
  return (
    <Link
      prefetch={false}
      href={vendor ? "/vendeur" : "/vendre"}
      className="bg-forest-600 hover:bg-forest-700 flex items-center gap-3 rounded-xl p-4 text-white xl:hidden"
    >
      <Store className="size-7 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-bold">
          {vendor ? "Votre boutique Kemdia" : "Devenir vendeur"}
        </span>
        <span className="block text-sm">
          {vendor ? "Gérez vos produits." : "Ouvrez votre boutique et touchez tout le Gabon."}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0" aria-hidden />
    </Link>
  );
}
