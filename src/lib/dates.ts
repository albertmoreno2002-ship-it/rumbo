// Fechas y periodos. Todo el cálculo de calendario se hace con aritmética UTC
// sobre claves "YYYY-MM-DD" para que los cambios de horario (DST) no rompan nada.

export type Horizon = 'year' | 'month' | 'week' | 'day';
export type DayKey = string; // 2027-03-14
export type WeekKey = string; // 2027-W11
export type MonthKey = string; // 2027-03
export type YearKey = string; // 2027

export const HORIZONS: Horizon[] = ['year', 'month', 'week', 'day'];

const pad = (n: number, len = 2) => String(n).padStart(len, '0');
const DAY_MS = 86_400_000;

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export const monthName = (m: number) => MESES[m - 1];
export const shortMonthName = (m: number) => MESES_CORTOS[m - 1];
export const weekdayName = (utcDay: number) => DIAS[utcDay];

/** Clave de día en hora local del dispositivo. */
export function toDayKey(d: Date = new Date()): DayKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parts(k: DayKey): [number, number, number] {
  const [y, m, d] = k.split('-').map(Number);
  return [y, m, d];
}

function toUtc(k: DayKey): Date {
  const [y, m, d] = parts(k);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtc(d: Date): DayKey {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Fecha local a medianoche para una clave de día. */
export function dayKeyToLocalDate(k: DayKey): Date {
  const [y, m, d] = parts(k);
  return new Date(y, m - 1, d);
}

export function addDays(k: DayKey, n: number): DayKey {
  const d = toUtc(k);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUtc(d);
}

/** Lunes = 0 … domingo = 6 */
export function weekdayIndex(k: DayKey): number {
  return (toUtc(k).getUTCDay() + 6) % 7;
}

export function isSunday(k: DayKey): boolean {
  return toUtc(k).getUTCDay() === 0;
}

export function isoWeekOf(k: DayKey): { year: number; week: number } {
  const d = toUtc(k);
  // El jueves de la semana decide el año ISO.
  d.setUTCDate(d.getUTCDate() - weekdayIndex(k) + 3);
  const year = d.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Idx = (jan4.getUTCDay() + 6) % 7;
  const week1Thursday = new Date(jan4.getTime() - jan4Idx * DAY_MS + 3 * DAY_MS);
  const week = 1 + Math.round((d.getTime() - week1Thursday.getTime()) / (7 * DAY_MS));
  return { year, week };
}

export const makeWeekKey = (year: number, week: number): WeekKey => `${year}-W${pad(week)}`;

export function weekKey(k: DayKey): WeekKey {
  const { year, week } = isoWeekOf(k);
  return makeWeekKey(year, week);
}

export function parseWeekKey(wk: WeekKey): { year: number; week: number } {
  const m = /^(\d{4})-W(\d{2})$/.exec(wk);
  if (!m) throw new Error(`Clave de semana inválida: ${wk}`);
  return { year: Number(m[1]), week: Number(m[2]) };
}

/** Lunes de la semana ISO indicada. */
export function weekStart(wk: WeekKey): DayKey {
  const { year, week } = parseWeekKey(wk);
  const jan4 = `${year}-01-04`;
  const mondayOfWeek1 = addDays(jan4, -weekdayIndex(jan4));
  return addDays(mondayOfWeek1, (week - 1) * 7);
}

export function weekDays(wk: WeekKey): DayKey[] {
  const s = weekStart(wk);
  return Array.from({ length: 7 }, (_, i) => addDays(s, i));
}

export function weeksInIsoYear(year: number): number {
  // El 28 de diciembre siempre cae en la última semana ISO del año.
  return isoWeekOf(`${year}-12-28`).week;
}

export function shiftWeek(wk: WeekKey, delta: number): WeekKey {
  return weekKey(addDays(weekStart(wk), delta * 7));
}

export const monthKey = (k: DayKey): MonthKey => k.slice(0, 7);
export const yearKey = (k: DayKey): YearKey => k.slice(0, 4);

export function shiftMonth(mk: MonthKey, delta: number): MonthKey {
  const [y, m] = mk.split('-').map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}`;
}

export function monthDays(mk: MonthKey): DayKey[] {
  const [y, m] = mk.split('-').map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${mk}-${pad(i + 1)}`);
}

/** Jueves de la semana: la semana "pertenece" a su mes y año. */
export function weekAnchor(wk: WeekKey): DayKey {
  return addDays(weekStart(wk), 3);
}

/** Periodo de un horizonte que contiene el día dado. */
export function periodKeyFor(h: Horizon, day: DayKey): string {
  switch (h) {
    case 'year': return yearKey(day);
    case 'month': return monthKey(day);
    case 'week': return weekKey(day);
    case 'day': return day;
  }
}

export function shiftPeriod(h: Horizon, key: string, delta: number): string {
  switch (h) {
    case 'year': return String(Number(key) + delta);
    case 'month': return shiftMonth(key, delta);
    case 'week': return shiftWeek(key, delta);
    case 'day': return addDays(key, delta);
  }
}

/** Primer día calendario de un periodo (útil para ordenar). */
export function periodStartDay(h: Horizon, key: string): DayKey {
  switch (h) {
    case 'year': return `${key}-01-01`;
    case 'month': return `${key}-01`;
    case 'week': return weekStart(key);
    case 'day': return key;
  }
}

export function parentHorizon(h: Horizon): Horizon | null {
  return h === 'day' ? 'week' : h === 'week' ? 'month' : h === 'month' ? 'year' : null;
}

export function childHorizon(h: Horizon): Horizon | null {
  return h === 'year' ? 'month' : h === 'month' ? 'week' : h === 'week' ? 'day' : null;
}

/** Periodo del horizonte padre que contiene a este periodo. */
export function parentPeriod(h: Horizon, key: string): string | null {
  switch (h) {
    case 'year': return null;
    case 'month': return key.slice(0, 4);
    case 'week': return monthKey(weekAnchor(key));
    case 'day': return weekKey(key);
  }
}

/** ¿La meta tiene un periodo válido para su horizonte? (copias antiguas o editadas a mano pueden traerlo vacío). */
export function hasPeriod(h: Horizon, key: string | undefined | null): boolean {
  if (!key) return false;
  switch (h) {
    case 'year': return /^\d{4}$/.test(key);
    case 'month': return /^\d{4}-(0[1-9]|1[0-2])$/.test(key);
    case 'week': return /^\d{4}-W\d{2}$/.test(key);
    case 'day': return /^\d{4}-\d{2}-\d{2}$/.test(key);
  }
}

export function periodLabel(h: Horizon, key: string): string {
  if (!hasPeriod(h, key)) return 'Sin fecha';
  switch (h) {
    case 'year': return key;
    case 'month': {
      const [y, m] = key.split('-').map(Number);
      return `${monthName(m)} ${y}`;
    }
    case 'week': {
      const { year, week } = parseWeekKey(key);
      return `semana ${week} de ${year}`;
    }
    case 'day': {
      const [y, m, d] = parts(key);
      return `${d} ${shortMonthName(m)} ${y}`;
    }
  }
}

export function longDayLabel(k: DayKey): string {
  const [, m, d] = parts(k);
  return `${weekdayName(toUtc(k).getUTCDay())} ${d} de ${monthName(m)}`;
}

export function weekRangeLabel(wk: WeekKey): string {
  const ds = weekDays(wk);
  const [, m1, d1] = parts(ds[0]);
  const [, m2, d2] = parts(ds[6]);
  return m1 === m2 ? `${d1}–${d2} ${shortMonthName(m1)}` : `${d1} ${shortMonthName(m1)} – ${d2} ${shortMonthName(m2)}`;
}

/** Marca de tiempo (ms) → clave de día local. */
export const dayKeyOfTime = (ms: number): DayKey => toDayKey(new Date(ms));

/** "HH:MM" del día dado → ms locales. */
export function timeOnDay(day: DayKey, hhmm: string): number {
  const [h, mi] = hhmm.split(':').map(Number);
  const [y, m, d] = parts(day);
  return new Date(y, m - 1, d, h, mi, 0, 0).getTime();
}
