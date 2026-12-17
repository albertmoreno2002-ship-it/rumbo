import { HORIZONS, periodKeyFor, toDayKey, type Horizon } from './dates';

/** El tablero arranca en 2027; antes de esa fecha, el mes empieza en enero de 2027. */
export function defaultPeriod(h: Horizon, today = toDayKey()): string {
  if (h === 'year') return String(Math.max(2027, Number(today.slice(0, 4))));
  if (h === 'day') return today;
  if (h === 'month') return periodKeyFor('month', today < '2027-01-01' ? '2027-01-04' : today);
  // La semana es siempre la real: es lo que toca de verdad ahora.
  return periodKeyFor('week', today);
}

export const GOAL_NOUN: Record<Horizon, { one: string; many: string; adj: string }> = {
  year: { one: 'meta anual', many: 'metas anuales', adj: 'anual' },
  month: { one: 'meta mensual', many: 'metas mensuales', adj: 'mensual' },
  week: { one: 'meta semanal', many: 'metas semanales', adj: 'semanal' },
  day: { one: 'meta del día', many: 'metas del día', adj: 'del día' },
};

/** «1 meta mensual» · «3 metas mensuales». `h` es el horizonte de las hijas. */
export const countLabel = (h: Horizon, n: number): string => `${n} ${n === 1 ? GOAL_NOUN[h].one : GOAL_NOUN[h].many}`;

export const isHorizon = (x: unknown): x is Horizon => HORIZONS.includes(x as Horizon);
