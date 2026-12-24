import { Clock } from "lucide-react";

/** Vitrine (S9-T05) : ce qui n'est pas encore possible, dit clairement. */
export function SalesClosedNotice({ children }: { children?: React.ReactNode }) {
  return (
    <div className="bg-ink-50 border-ink-100 text-ink-700 flex items-start gap-3 rounded-xl border p-4 text-sm">
      <Clock className="text-ink-500 mt-0.5 size-5 shrink-0" aria-hidden />
      <div>
        <p className="text-ink-900 font-semibold">Commande et livraison bientôt disponibles</p>
        <p className="mt-0.5">
          {children ??
            "Découvrez dès maintenant les produits de nos vendeurs. La commande en ligne ouvrira prochainement."}
        </p>
      </div>
    </div>
  );
}
