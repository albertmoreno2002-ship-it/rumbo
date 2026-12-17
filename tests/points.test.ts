import { describe, expect, it } from 'vitest';
import { goalPointDiff, levelFor, levelThreshold, pointsByDay, totalPoints } from '../src/lib/points';
import { dailyStreak, weeklyStreak } from '../src/lib/streaks';
import { event, goal } from './factories';

describe('niveles', () => {
  it('umbrales 0, 100, 300, 600', () => {
    expect([1, 2, 3, 4].map(levelThreshold)).toEqual([0, 100, 300, 600]);
  });
  it('levelFor en los bordes', () => {
    expect(levelFor(0).level).toBe(1);
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100).level).toBe(2);
    expect(levelFor(299).level).toBe(2);
    expect(levelFor(300).level).toBe(3);
    expect(levelFor(600).level).toBe(4);
  });
  it('progreso dentro del nivel', () => {
    const l = levelFor(200); // nivel 2: 100..300
    expect(l.into).toBe(100);
    expect(l.span).toBe(200);
    expect(l.progress).toBeCloseTo(0.5);
  });
});

describe('puntos', () => {
  it('suma y agrupa por día; ignora borrados; nunca resta', () => {
    const evs = [
      event({ day: '2027-01-04', points: 10 }),
      event({ day: '2027-01-04', points: 5 }),
      event({ day: '2027-01-05', points: 30 }),
      event({ day: '2027-01-05', points: 99, deleted: true }),
    ];
    expect(totalPoints(evs)).toBe(45);
    expect(pointsByDay(evs).get('2027-01-04')).toBe(15);
    expect(pointsByDay(evs).get('2027-01-05')).toBe(30);
  });
  it('goalPointDiff concede puntos una sola vez por meta hecha', () => {
    const g = goal({ id: 'a', status: 'done', points: 40 });
    const first = goalPointDiff([g], [], '2027-02-01');
    expect(first.add).toHaveLength(1);
    expect(first.add[0]).toMatchObject({ id: 'goal:a', points: 40, day: '2027-02-01' });
    const existing = [event({ id: 'goal:a', kind: 'goal', refId: 'a', points: 40 })];
    const second = goalPointDiff([g], existing, '2027-02-02');
    expect(second.add).toHaveLength(0);
    expect(second.remove).toHaveLength(0);
  });
  it('retira los puntos si la meta deja de estar hecha', () => {
    const g = goal({ id: 'a', status: 'pending' });
    const existing = [event({ id: 'goal:a', kind: 'goal', refId: 'a', points: 40 })];
    expect(goalPointDiff([g], existing, '2027-02-02').remove).toEqual(['goal:a']);
  });
  it('un padre cuyo hijo se completa del todo también puntúa', () => {
    const p = goal({ id: 'p', points: 100 });
    const c = goal({ id: 'c', parentId: 'p', status: 'done', points: 5 });
    const diff = goalPointDiff([p, c], [], '2027-02-02');
    expect(diff.add.map((a) => a.id).sort()).toEqual(['goal:c', 'goal:p']);
  });
});

describe('rachas diarias', () => {
  it('cuenta días consecutivos hasta hoy', () => {
    const s = dailyStreak(['2027-01-02', '2027-01-03', '2027-01-04'], '2027-01-04');
    expect(s).toEqual({ current: 3, best: 3 });
  });
  it('si hoy aún no está hecho, la racha sigue viva desde ayer', () => {
    expect(dailyStreak(['2027-01-02', '2027-01-03'], '2027-01-04').current).toBe(2);
  });
  it('se rompe si falta ayer y hoy', () => {
    const s = dailyStreak(['2027-01-01', '2027-01-02'], '2027-01-04');
    expect(s.current).toBe(0);
    expect(s.best).toBe(2);
  });
  it('la mejor racha se conserva tras romperse y cruza el año', () => {
    const s = dailyStreak(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-05'], '2027-01-05');
    expect(s).toEqual({ current: 1, best: 4 });
  });
  it('sin datos', () => {
    expect(dailyStreak([], '2027-01-04')).toEqual({ current: 0, best: 0 });
  });
});

describe('rachas semanales', () => {
  it('cruzan el cambio de año ISO (2026-W53 → 2027-W01)', () => {
    const s = weeklyStreak(['2026-W52', '2026-W53', '2027-W01'], '2027-W01');
    expect(s).toEqual({ current: 3, best: 3 });
  });
  it('la semana en curso sin completar no rompe la racha', () => {
    expect(weeklyStreak(['2027-W01', '2027-W02'], '2027-W03').current).toBe(2);
  });
  it('un hueco la rompe', () => {
    expect(weeklyStreak(['2027-W01', '2027-W03'], '2027-W03')).toEqual({ current: 1, best: 1 });
  });
});

import { habitStreaks } from '../src/lib/stats';
import type { Habit, HabitLog } from '../src/lib/types';

describe('rachas por hábito', () => {
  const mkHabit = (id: string, kind: 'daily' | 'weekly'): Habit => ({
    id, name: id, kind, points: 10, target: kind === 'weekly' ? 3 : 1, icon: 'star', order: 0, createdAt: 0, updatedAt: 0,
  });
  const log = (habitId: string, period: string, done = true): HabitLog => ({
    id: `${habitId}:${period}`, habitId, period, count: done ? 1 : 0, done, createdAt: 0, updatedAt: 0,
  });
  it('separa hábitos diarios y semanales', () => {
    const res = habitStreaks(
      [mkHabit('a', 'daily'), mkHabit('b', 'weekly')],
      [log('a', '2027-01-03'), log('a', '2027-01-04'), log('b', '2026-W53'), log('b', '2027-W01'), log('a', '2027-01-02', false)],
      '2027-01-04',
    );
    expect(res.get('a')).toEqual({ current: 2, best: 2 });
    expect(res.get('b')).toEqual({ current: 2, best: 2 });
  });
});
