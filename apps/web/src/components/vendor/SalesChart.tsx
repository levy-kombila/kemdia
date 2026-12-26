"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { formatFCFA, formatShortDate } from "@/lib/format";
import { niceMax, type SalesDay } from "@/lib/vendor/sales";

const WIDTH = 600;
const HEIGHT = 160;

const label = (day: SalesDay) =>
  `${formatShortDate(day.date)} : ${formatFCFA(day.amount)}, ${day.orders} commande${day.orders > 1 ? "s" : ""}`;

/**
 * Ventes par jour (S9-T03), espaces vendeur et équipe : une barre par jour, dessinée en SVG sans bibliothèque. Toucher ou survoler un jour montre
 * son montant ; le tableau dit la même chose aux lecteurs d'écran et au clavier.
 */
export function SalesChart({
  days,
  empty = "Pas encore de vente sur cette période. Vos ventes de chaque jour s'afficheront ici.",
}: {
  days: SalesDay[];
  empty?: string;
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  const top = niceMax(Math.max(...days.map((d) => d.amount)));
  const slot = WIDTH / days.length;
  const day = chosen === null ? null : days[chosen];
  const sold = days.filter((d) => d.orders > 0);

  if (sold.length === 0) {
    return <p className="text-ink-500 rounded-lg py-6 text-center text-sm">{empty}</p>;
  }
  return (
    <div>
      <p className="text-ink-700 mb-2 min-h-5 text-sm" aria-hidden>
        {day ? label(day) : "Touchez un jour pour voir son montant."}
      </p>
      <div className="text-ink-500 flex justify-between text-xs" aria-hidden>
        <span>{formatFCFA(top)}</span>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="h-40 w-full"
        aria-hidden
        onPointerLeave={(event) => {
          // Au doigt, le montant reste affiché quand le doigt se lève
          if (event.pointerType === "mouse") setChosen(null);
        }}
      >
        {[0, HEIGHT / 2, HEIGHT - 0.5].map((y) => (
          <line
            key={y}
            x1={0}
            x2={WIDTH}
            y1={y}
            y2={y}
            className="stroke-ink-200"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {days.map((d, i) => {
          const height = (d.amount / top) * HEIGHT;
          return (
            <g key={d.date}>
              <rect
                x={i * slot + 2}
                y={HEIGHT - height}
                width={slot - 4}
                height={height}
                rx={2}
                className={cn(i === chosen ? "fill-forest-700" : "fill-forest-600")}
              />
              {/* Zone à toucher : toute la hauteur, plus large que la barre */}
              <rect
                x={i * slot}
                y={0}
                width={slot}
                height={HEIGHT}
                fill="transparent"
                onPointerEnter={() => setChosen(i)}
                onPointerDown={() => setChosen(i)}
              />
            </g>
          );
        })}
      </svg>
      <div className="text-ink-500 mt-1 flex justify-between text-xs" aria-hidden>
        <span>{formatShortDate(days[0]!.date)}</span>
        <span>Aujourd&apos;hui</span>
      </div>
      <details className="mt-3 text-sm">
        <summary className="text-brand-700 cursor-pointer font-semibold">
          Voir les chiffres jour par jour
        </summary>
        <table className="mt-2 w-full max-w-md">
          <caption className="sr-only">Ventes par jour, jours sans vente non affichés</caption>
          <thead>
            <tr className="text-ink-500 text-left">
              <th scope="col" className="py-1 pr-3 font-medium">
                Jour
              </th>
              <th scope="col" className="py-1 pr-3 text-right font-medium">
                Commandes
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Montant
              </th>
            </tr>
          </thead>
          <tbody>
            {sold.toReversed().map((d) => (
              <tr key={d.date} className="border-ink-100 border-t">
                <th scope="row" className="py-1 pr-3 text-left font-normal">
                  {formatShortDate(d.date)}
                </th>
                <td className="py-1 pr-3 text-right tabular-nums">{d.orders}</td>
                <td className="py-1 text-right tabular-nums">{formatFCFA(d.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
