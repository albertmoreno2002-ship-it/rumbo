import { totalPoints } from './points';
import type { PointEvent, Redemption } from './types';

export interface Balance {
  /** Todo lo que se ha ganado alguna vez (no baja al canjear; define el nivel). */
  total: number;
  /** Lo gastado en canjes. */
  spent: number;
  /** total − gastado: lo que se puede canjear ahora. */
  available: number;
}

const safe = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? n : 0);

export function balance(events: PointEvent[], redemptions: Redemption[]): Balance {
  const total = totalPoints(events);
  const spent = redemptions.reduce((s, r) => (r.deleted ? s : s + safe(r.cost)), 0);
  return { total, spent, available: total - spent };
}

export const canRedeem = (b: Balance, cost: number): boolean => Number.isFinite(cost) && cost > 0 && b.available >= cost;

/** Coste válido: entero ≥ 1. */
export const normalizeCost = (n: unknown): number => {
  const v = Math.round(Number(n));
  return Number.isFinite(v) && v >= 1 ? v : 0;
};
