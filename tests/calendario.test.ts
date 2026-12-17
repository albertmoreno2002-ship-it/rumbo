import { describe, expect, it } from 'vitest';
import { addDays, dayKeyOfTime, isoWeekOf, makeWeekKey, monthDays, parentPeriod, shiftMonth, shiftPeriod, shiftWeek, timeOnDay, weekDays, weekKey, weekStart, weeksInIsoYear } from '../src/lib/dates';
import { remindersByDay, upcomingDays } from '../src/lib/calendar';
import { countLabel, defaultPeriod } from '../src/lib/periods';
import { pct } from '../src/lib/format';
import { pointRules } from '../src/lib/rules';
import { DEFAULT_GOAL_POINTS, DEFAULT_REMINDER_POINTS } from '../src/lib/points';
import { reminder } from './factories';

describe('semanas ISO', () => {
  it('el 1 de enero de 2027 todavía es la semana 53 de 2026', () => {
    expect(isoWeekOf('2027-01-01')).toEqual({ year: 2026, week: 53 });
    expect(weekKey('2027-01-03')).toBe('2026-W53');
    expect(weekKey('2027-01-04')).toBe('2027-W01');
  });
  it('2026 tiene 53 semanas y 2027 tiene 52', () => {
    expect(weeksInIsoYear(2026)).toBe(53);
    expect(weeksInIsoYear(2027)).toBe(52);
  });
  it('el lunes de la semana 1 de 2027 es el 4 de enero', () => {
    expect(weekStart('2027-W01')).toBe('2027-01-04');
    expect(weekStart('2026-W53')).toBe('2026-12-28');
  });
  it('una semana va de lunes a domingo', () => {
    const d = weekDays('2027-W01');
    expect(d[0]).toBe('2027-01-04');
    expect(d[6]).toBe('2027-01-10');
    expect(d).toHaveLength(7);
  });
  it('el 29 de diciembre de 2025 ya es 2026-W01', () => {
    expect(weekKey('2025-12-29')).toBe('2026-W01');
    expect(weekKey('2025-12-28')).toBe('2025-W52');
  });
  it('makeWeekKey rellena con ceros', () => {
    expect(makeWeekKey(2027, 5)).toBe('2027-W05');
  });
});

describe('cambio de año', () => {
  it('la semana siguiente a 2026-W53 es 2027-W01, y la anterior vuelve', () => {
    expect(shiftWeek('2026-W53', 1)).toBe('2027-W01');
    expect(shiftWeek('2027-W01', -1)).toBe('2026-W53');
  });
  it('los meses saltan de diciembre a enero en ambos sentidos', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(shiftMonth('2027-01', -13)).toBe('2025-12');
    expect(shiftMonth('2027-11', 3)).toBe('2028-02');
  });
  it('shiftPeriod funciona en año, mes, semana y día', () => {
    expect(shiftPeriod('year', '2027', 1)).toBe('2028');
    expect(shiftPeriod('month', '2027-12', 1)).toBe('2028-01');
    expect(shiftPeriod('week', '2027-W52', 1)).toBe('2028-W01');
    expect(shiftPeriod('day', '2027-12-31', 1)).toBe('2028-01-01');
  });
  it('addDays cruza el fin de año y el 29 de febrero', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(monthDays('2028-02')).toHaveLength(29);
    expect(monthDays('2027-02')).toHaveLength(28);
  });
  it('la semana 53 de 2026 cuelga de diciembre de 2026 (por su jueves) y la 1 de 2027 de enero', () => {
    expect(parentPeriod('week', '2026-W53')).toBe('2026-12');
    expect(parentPeriod('week', '2027-W01')).toBe('2027-01');
    expect(parentPeriod('month', '2027-01')).toBe('2027');
  });
  it('el tablero arranca en 2027, pero mes y semana son los reales de la fecha del dispositivo', () => {
    expect(defaultPeriod('year', '2026-12-17')).toBe('2027');
    expect(defaultPeriod('month', '2026-12-17')).toBe('2026-12');
    expect(defaultPeriod('week', '2026-12-17')).toBe('2026-W51');
    expect(defaultPeriod('month', '2027-03-14')).toBe('2027-03');
    expect(defaultPeriod('year', '2028-03-01')).toBe('2028');
  });
});

describe('calendario de recordatorios', () => {
  const a = reminder({ dueAt: timeOnDay('2027-01-05', '18:00'), title: 'tarde' });
  const b = reminder({ dueAt: timeOnDay('2027-01-05', '09:00'), title: 'mañana' });
  const c = reminder({ dueAt: timeOnDay('2027-01-07', '10:00'), title: 'jueves' });
  const hecho = reminder({ dueAt: timeOnDay('2027-01-06', '10:00'), status: 'done' });
  const borrado = reminder({ dueAt: timeOnDay('2027-01-05', '10:00'), deleted: true });
  it('agrupa por día y ordena por hora; ignora los borrados', () => {
    const m = remindersByDay([a, b, c, hecho, borrado]);
    expect(m.get('2027-01-05')?.map((r) => r.title)).toEqual(['mañana', 'tarde']);
    expect(m.get('2027-01-07')).toHaveLength(1);
    expect(dayKeyOfTime(a.dueAt)).toBe('2027-01-05');
  });
  it('«próximos días» da solo lo abierto de los 7 días siguientes, sin incluir hoy', () => {
    const lejos = reminder({ dueAt: timeOnDay('2027-01-20', '10:00') });
    const res = upcomingDays([a, b, c, hecho, lejos], '2027-01-05', addDays, 7);
    expect(res.map((x) => x.day)).toEqual(['2027-01-07']);
  });
});

describe('textos y reglas', () => {
  it('el porcentaje tiene un solo formato: «45 %» con espacio duro', () => {
    expect(pct(0)).toBe('0 %');
    expect(pct(44.6)).toBe('45 %');
    expect(pct(NaN)).toBe('0 %');
  });
  it('«X metas mensuales» en vez de «hijas»', () => {
    expect(countLabel('month', 1)).toBe('1 meta mensual');
    expect(countLabel('month', 2)).toBe('2 metas mensuales');
    expect(countLabel('week', 3)).toBe('3 metas semanales');
  });
  it('las reglas de puntos usan las cifras reales de la app', () => {
    const texto = pointRules().map((r) => r.text).join(' ');
    expect(texto).toContain(String(DEFAULT_GOAL_POINTS.year));
    expect(texto).toContain(String(DEFAULT_REMINDER_POINTS));
    expect(pointRules().length).toBeGreaterThanOrEqual(6);
    expect(texto).not.toMatch(/\b(Done|Reschedule|points)\b/);
  });
});
