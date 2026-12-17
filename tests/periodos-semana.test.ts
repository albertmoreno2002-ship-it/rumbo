import { describe, expect, it } from 'vitest';
import { defaultPeriod, periodKicker } from '../src/lib/periods';
import { buildTree } from '../src/lib/progress';
import { weekSummary, weekSummaryText } from '../src/lib/weekSummary';
import { timeOnDay } from '../src/lib/dates';
import type { Habit, HabitLog } from '../src/lib/types';
import { goal, reminder } from './factories';

const hoy = '2026-12-17'; // jueves de la semana 51 de 2026

const habito = (over: Partial<Habit> = {}): Habit => ({
  id: 'h1', name: 'Crear videos', icon: 'video', kind: 'weekly', points: 30, target: 3, order: 1, createdAt: 0, updatedAt: 0, ...over,
} as Habit);
const log = (habitId: string, period: string, count: number): HabitLog => ({ id: `${habitId}:${period}`, habitId, period, count, done: count > 0, createdAt: 0, updatedAt: 0 });

describe('periodo por defecto', () => {
  it('Mes abre en el mes real: el 17 de diciembre de 2026 es 2026-12', () => {
    expect(defaultPeriod('month', hoy)).toBe('2026-12');
  });
  it('Semana abre en la semana real', () => {
    expect(defaultPeriod('week', hoy)).toBe('2026-W51');
    expect(defaultPeriod('week', '2027-01-01')).toBe('2026-W53'); // cambio de año ISO
  });
  it('cambia sola con la fecha del dispositivo', () => {
    expect(defaultPeriod('month', '2027-01-01')).toBe('2027-01');
    expect(defaultPeriod('month', '2027-02-28')).toBe('2027-02');
  });
});

describe('etiquetas «Este mes» / «Esta semana»', () => {
  it('solo aparecen si el periodo mostrado es el de hoy', () => {
    expect(periodKicker('month', '2026-12', hoy)).toBe('Este mes');
    expect(periodKicker('week', '2026-W51', hoy)).toBe('Esta semana');
  });
  it('en cualquier otro periodo se muestra su nombre', () => {
    expect(periodKicker('month', '2027-01', hoy)).toBe('Enero 2027');
    expect(periodKicker('week', '2026-W52', hoy)).toBe('Semana 52 · 21–27 dic');
  });
});

describe('Semana: resumen y mensaje vacío', () => {
  const sinNada = { goals: [], tree: buildTree([]), habits: [], logs: [], reminders: [] };

  it('«Aún no hay metas en este periodo» solo si no hay metas ni recordatorios', () => {
    expect(weekSummaryText(weekSummary('2026-W51', sinNada))).toBe('Aún no hay metas en este periodo');
  });
  it('con un hábito semanal ya no dice que no hay metas', () => {
    const s = weekSummary('2026-W51', { ...sinNada, habits: [habito()], logs: [log('h1', '2026-W51', 1)] });
    expect(s).toMatchObject({ total: 1, done: 0 });
    expect(weekSummaryText(s)).toBe('0 de 1 metas cumplidas esta semana');
  });
  it('con solo recordatorios tampoco es «sin metas» a secas', () => {
    const r = reminder({ dueAt: timeOnDay('2026-12-18', '09:00') });
    const texto = weekSummaryText(weekSummary('2026-W51', { ...sinNada, reminders: [r] }));
    expect(texto).toBe('Sin metas semanales; 1 recordatorio esta semana');
    expect(texto).not.toContain('Aún no hay metas');
  });
  it('un recordatorio de otra semana o borrado no cuenta', () => {
    const otra = reminder({ dueAt: timeOnDay('2026-12-28', '09:00') });
    const borrado = reminder({ dueAt: timeOnDay('2026-12-18', '09:00'), deleted: true });
    expect(weekSummary('2026-W51', { ...sinNada, reminders: [otra, borrado] }).reminders).toBe(0);
  });
  it('cuenta metas semanales al 100 % y hábitos que llegaron a su objetivo', () => {
    const hecha = goal({ horizon: 'week', period: '2026-W51', status: 'done' });
    const abierta = goal({ horizon: 'week', period: '2026-W51' });
    const otraSemana = goal({ horizon: 'week', period: '2026-W50', status: 'done' });
    const goals = [hecha, abierta, otraSemana];
    const s = weekSummary('2026-W51', { goals, tree: buildTree(goals), habits: [habito(), habito({ id: 'h2', target: 2 })], logs: [log('h1', '2026-W51', 3), log('h2', '2026-W51', 1), log('h2', '2026-W50', 2)], reminders: [] });
    expect(s).toMatchObject({ total: 4, done: 2 });
    expect(weekSummaryText(s)).toBe('2 de 4 metas cumplidas esta semana');
  });
  it('en una semana que no es la actual dice «en la semana»', () => {
    expect(weekSummaryText({ total: 3, done: 1, reminders: 0 }, false)).toBe('1 de 3 metas cumplidas en la semana');
  });
});
