import type { VendorDashboard } from "@kemdia/contracts";

/** Évolution en pourcentage entier ; `null` : rien avant, donc rien à comparer (S9-T03). */
export function changePercent(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** Phrase sous un chiffre : « +25 % par rapport aux 30 jours d'avant ». */
export function changeText(current: number, previous: number, days: number): string {
  const change = changePercent(current, previous);
  if (change === null) return `Aucune vente les ${days} jours d'avant`;
  if (change === 0) return `Comme les ${days} jours d'avant`;
  return `${change > 0 ? "+" : ""}${change} % par rapport aux ${days} jours d'avant`;
}

/** Haut du graphique : 1, 2 ou 5 suivi de zéros, jamais plus bas que la plus grande barre. */
export function niceMax(max: number): number {
  if (max <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((n) => n * power).find((n) => n >= max)!;
}

export type SalesDay = VendorDashboard["sales"]["days"][number];
