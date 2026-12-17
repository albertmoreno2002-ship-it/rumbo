import { derivedStatus, goalProgress, buildTree } from './progress';
import type { Goal } from './types';

/** El repaso anual se hace en diciembre (año que acaba) o en enero (año que acaba de terminar). */
export const isAnnualReviewTime = (today: string): boolean => today.slice(5, 7) === '12' || today.slice(5, 7) === '01';

/** Año que se repasa: en enero, el anterior; en diciembre, el actual. */
export function defaultReviewYear(today: string): string {
  const y = Number(today.slice(0, 4));
  return String(today.slice(5, 7) === '01' ? y - 1 : y);
}

/**
 * Año que se abre por defecto: el que toca por fecha; si ese año no tiene metas anuales
 * (p. ej. en diciembre de 2026 el tablero ya es el de 2027), el año más cercano que sí las tenga.
 */
export function pickReviewYear(goals: Goal[], today: string): string {
  const base = defaultReviewYear(today);
  const years = [...new Set(goals.filter((g) => !g.deleted && g.horizon === 'year').map((g) => g.period))].sort();
  if (years.length === 0 || years.includes(base)) return base;
  return years.reduce((best, y) => (Math.abs(Number(y) - Number(base)) < Math.abs(Number(best) - Number(base)) ? y : best), years[0]);
}

export const nextYear = (year: string): string => String(Number(year) + 1);

export interface YearReview {
  total: number;
  done: Goal[];
  /** Las no cumplidas, con su avance (0-100). */
  pending: Array<{ goal: Goal; progress: number }>;
}

/** Metas anuales del año: las cumplidas y las que no. */
export function yearReview(goals: Goal[], year: string): YearReview {
  const live = goals.filter((g) => !g.deleted);
  const tree = buildTree(live);
  const annual = live.filter((g) => g.horizon === 'year' && g.period === year).sort((a, b) => a.order - b.order);
  const done: Goal[] = [];
  const pending: YearReview['pending'] = [];
  for (const g of annual) {
    if (derivedStatus(g, tree) === 'done') done.push(g);
    else pending.push({ goal: g, progress: goalProgress(g, tree) });
  }
  return { total: annual.length, done, pending };
}
