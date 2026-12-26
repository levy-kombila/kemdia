/** Ventes d'une boutique par jour (S9-T03, ADR-0090). Libreville est toujours à UTC + 1 h, sans heure d'été. */
const DAY_MS = 86_400_000;
const OFFSET_MS = 3_600_000;

export type DaySales = { date: string; orders: number; amount: number };
export type SalesTotal = { orders: number; amount: number };
export type ShopSales = { days: DaySales[]; current: SalesTotal; previous: SalesTotal };

/** Jour de Libreville, « AAAA-MM-JJ ». */
const dayOf = (at: number) => new Date(at + OFFSET_MS).toISOString().slice(0, 10);

/** Minuit à Libreville, `count` jours avant aujourd'hui (0 : aujourd'hui). */
export function dayStart(now: Date, count: number): Date {
  const today = Math.floor((now.getTime() + OFFSET_MS) / DAY_MS) * DAY_MS - OFFSET_MS;
  return new Date(today - count * DAY_MS);
}

/** Les `length` derniers jours, aujourd'hui compris (0 vente comprise), et les `length` jours d'avant. */
export function shopSales(rows: readonly DaySales[], now: Date, length: number): ShopSales {
  const byDay = new Map(rows.map((r) => [r.date, r]));
  const window = (from: number): DaySales[] =>
    Array.from({ length }, (_, i) => {
      const date = dayOf(dayStart(now, from - i).getTime());
      const { orders = 0, amount = 0 } = byDay.get(date) ?? {};
      return { date, orders, amount };
    });
  const total = (days: readonly DaySales[]): SalesTotal => ({
    orders: days.reduce((n, d) => n + d.orders, 0),
    amount: days.reduce((n, d) => n + d.amount, 0),
  });
  const days = window(length - 1);
  return { days, current: total(days), previous: total(window(2 * length - 1)) };
}
