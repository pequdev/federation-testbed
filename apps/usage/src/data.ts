// apps/usage/src/data.ts: synthetic usage for a usage-based plan. The unit prices are example values made up for
// the testbed, not anyone's price list; the point is the shape of the view, not the numbers.
import { rng } from './rng';

export interface Day {
  date: string;
  ingressGb: number;
  egressGb: number;
  storageGbHours: number;
}

export const EXAMPLE_PRICES = { ingressGb: 0.05, egressGb: 0.08, storageGbHours: 0.0001 } as const;

export function month(seed: number, year = 2026, monthIndex = 0): Day[] {
  const next = rng(seed);
  const days = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return Array.from({ length: days }, (_, i) => {
    const weekend = [0, 6].includes(new Date(Date.UTC(year, monthIndex, i + 1)).getUTCDay());
    const base = weekend ? 0.55 : 1;
    return {
      date: new Date(Date.UTC(year, monthIndex, i + 1)).toISOString().slice(0, 10),
      ingressGb: Math.round((180 + next() * 90) * base),
      egressGb: Math.round((240 + next() * 140) * base),
      storageGbHours: Math.round(24 * (2000 + i * 15 + next() * 50)),
    };
  });
}

export function cost(days: Day[]) {
  const sum = (k: keyof typeof EXAMPLE_PRICES) => days.reduce((s, d) => s + d[k], 0);
  const lines = (Object.keys(EXAMPLE_PRICES) as (keyof typeof EXAMPLE_PRICES)[]).map((k) => ({
    item: k,
    quantity: sum(k),
    price: EXAMPLE_PRICES[k],
    amount: Math.round(sum(k) * EXAMPLE_PRICES[k] * 100) / 100,
  }));
  return { lines, total: Math.round(lines.reduce((s, l) => s + l.amount, 0) * 100) / 100 };
}
