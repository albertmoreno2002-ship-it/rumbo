import { describe, expect, it } from 'vitest';
import {
  addDays, isoWeekOf, weekKey, weekStart, weekDays, weeksInIsoYear, shiftWeek, shiftMonth,
  periodKeyFor, parentPeriod, periodLabel, shiftPeriod, monthDays, weekdayIndex, weekRangeLabel,
} from '../src/lib/dates';

describe('semanas ISO', () => {
  it('1 de enero de 2027 (viernes) pertenece a la semana 53 de 2026', () => {
    expect(isoWeekOf('2027-01-01')).toEqual({ year: 2026, week: 53 });
    expect(weekKey('2027-01-03')).toBe('2026-W53');
  });
  it('el lunes 4 de enero de 2027 abre la semana 1 de 2027', () => {
    expect(weekKey('2027-01-04')).toBe('2027-W01');
    expect(weekStart('2027-W01')).toBe('2027-01-04');
  });
  it('30 de diciembre de 2024 ya es semana 1 de 2025', () => {
    expect(weekKey('2024-12-30')).toBe('2025-W01');
  });
  it('31 de diciembre de 2026 sigue en la semana 53 de 2026', () => {
    expect(weekKey('2026-12-31')).toBe('2026-W53');
  });
  it('años con 52 y con 53 semanas', () => {
    expect(weeksInIsoYear(2026)).toBe(53);
    expect(weeksInIsoYear(2027)).toBe(52);
    expect(weeksInIsoYear(2020)).toBe(53);
    expect(weeksInIsoYear(2025)).toBe(52);
  });
  it('semana 12 de 2027: del 22 al 28 de marzo', () => {
    expect(weekStart('2027-W12')).toBe('2027-03-22');
    expect(weekDays('2027-W12')[6]).toBe('2027-03-28');
    expect(weekRangeLabel('2027-W12')).toBe('22–28 mar');
  });
  it('cruce de año al avanzar y retroceder semanas', () => {
    expect(shiftWeek('2026-W52', 1)).toBe('2026-W53');
    expect(shiftWeek('2026-W53', 1)).toBe('2027-W01');
    expect(shiftWeek('2027-W01', -1)).toBe('2026-W53');
    expect(shiftWeek('2027-W01', -2)).toBe('2026-W52');
  });
  it('lunes = 0 y domingo = 6', () => {
    expect(weekdayIndex('2027-03-22')).toBe(0);
    expect(weekdayIndex('2027-03-28')).toBe(6);
  });
});

describe('días, meses y periodos', () => {
  it('addDays cruza mes, año y bisiestos', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
  it('no se rompe en cambios de horario (marzo/octubre)', () => {
    expect(addDays('2027-03-27', 1)).toBe('2027-03-28');
    expect(addDays('2027-10-30', 1)).toBe('2027-10-31');
    expect(addDays('2027-10-30', 2)).toBe('2027-11-01');
  });
  it('shiftMonth cruza el año', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(shiftMonth('2027-01', 13)).toBe('2028-02');
  });
  it('monthDays respeta febrero', () => {
    expect(monthDays('2027-02')).toHaveLength(28);
    expect(monthDays('2028-02')).toHaveLength(29);
  });
  it('periodKeyFor y parentPeriod forman la jerarquía año→mes→semana→día', () => {
    const day = '2027-03-24';
    expect(periodKeyFor('year', day)).toBe('2027');
    expect(periodKeyFor('month', day)).toBe('2027-03');
    expect(periodKeyFor('week', day)).toBe('2027-W12');
    expect(parentPeriod('day', day)).toBe('2027-W12');
    expect(parentPeriod('week', '2027-W12')).toBe('2027-03');
    expect(parentPeriod('month', '2027-03')).toBe('2027');
    expect(parentPeriod('year', '2027')).toBeNull();
  });
  it('la semana 53 de 2026 pertenece a diciembre de 2026 (por su jueves)', () => {
    expect(parentPeriod('week', '2026-W53')).toBe('2026-12');
    expect(parentPeriod('week', '2027-W01')).toBe('2027-01');
  });
  it('etiquetas en español', () => {
    expect(periodLabel('year', '2027')).toBe('2027');
    expect(periodLabel('month', '2027-03')).toBe('marzo 2027');
    expect(periodLabel('week', '2027-W12')).toBe('semana 12 de 2027');
    expect(periodLabel('day', '2026-12-17')).toBe('17 dic 2026');
  });
  it('shiftPeriod funciona en los cuatro horizontes', () => {
    expect(shiftPeriod('year', '2027', 1)).toBe('2028');
    expect(shiftPeriod('month', '2027-12', 1)).toBe('2028-01');
    expect(shiftPeriod('week', '2027-W52', 1)).toBe('2028-W01');
    expect(shiftPeriod('day', '2027-12-31', 1)).toBe('2028-01-01');
  });
});
