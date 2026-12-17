import { HORIZONS, parseWeekKey, periodKeyFor, periodLabel, toDayKey, weekRangeLabel, type Horizon } from './dates';

/** Periodo que se abre por defecto: el año del tablero (2027 como mínimo) y el mes y la semana reales de hoy. */
export function defaultPeriod(h: Horizon, today = toDayKey()): string {
  if (h === 'year') return String(Math.max(2027, Number(today.slice(0, 4))));
  if (h === 'day') return today;
  // Mes y semana son siempre los reales, según la fecha del dispositivo.
  if (h === 'month') return periodKeyFor('month', today);
  return periodKeyFor('week', today);
}

/** «Este mes» / «Esta semana» solo si el periodo mostrado es el de hoy; si no, su nombre («Enero 2027», «Semana 2 · 11–17 ene»). */
export function periodKicker(h: 'month' | 'week', period: string, today = toDayKey()): string {
  if (period === periodKeyFor(h, today)) return h === 'month' ? 'Este mes' : 'Esta semana';
  if (h === 'week') return `Semana ${parseWeekKey(period).week} · ${weekRangeLabel(period)}`;
  const label = periodLabel('month', period);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Encabezado de un repaso: solo el periodo («Semana 51 · 14–20 dic», «Diciembre 2026»). */
export function reviewPeriodLabel(kind: 'week' | 'month', period: string): string {
  if (kind === 'week') return `Semana ${parseWeekKey(period).week} · ${weekRangeLabel(period)}`;
  const label = periodLabel('month', period);
  return label.charAt(0).toUpperCase() + label.slice(1);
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
