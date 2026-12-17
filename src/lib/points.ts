import type { Goal, PointEvent } from './types';
import { buildTree, derivedStatus } from './progress';
import type { DayKey } from './dates';

/** Puntos por defecto según el horizonte de la meta. */
export const DEFAULT_GOAL_POINTS = { year: 100, month: 40, week: 15, day: 5 } as const;
export const DEFAULT_HABIT_POINTS = 10;
export const DEFAULT_WEEKLY_POINTS = 30;
export const DEFAULT_REMINDER_POINTS = 5;

/** Umbral acumulado del nivel n: 0, 100, 300, 600, 1000… (50·n·(n−1)). */
export const levelThreshold = (n: number) => 50 * n * (n - 1);

export interface LevelInfo {
  level: number;
  /** Puntos acumulados dentro del nivel actual. */
  into: number;
  /** Puntos que faltan para el siguiente. */
  span: number;
  /** 0-1 */
  progress: number;
}

export function levelFor(total: number): LevelInfo {
  const t = Math.max(0, total);
  const level = Math.floor((1 + Math.sqrt(1 + (4 * t) / 50)) / 2);
  const lo = levelThreshold(level);
  const hi = levelThreshold(level + 1);
  return { level, into: t - lo, span: hi - lo, progress: (t - lo) / (hi - lo) };
}

/** Un dato corrupto (texto, NaN, Infinity) cuenta como 0: antes se SUMABA como texto y el marcador se rompía. */
const safe = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? n : 0);

export const totalPoints = (events: PointEvent[]) =>
  events.reduce((s, e) => (e.deleted ? s : s + safe(e.points)), 0);

export function pointsByDay(events: PointEvent[]): Map<DayKey, number> {
  const m = new Map<DayKey, number>();
  for (const e of events) if (!e.deleted) m.set(e.day, (m.get(e.day) ?? 0) + safe(e.points));
  return m;
}

// Las claves de evento son deterministas: marcar dos veces no duplica y
// dos dispositivos que marcan lo mismo producen el mismo registro.
export const habitEventId = (habitId: string, day: DayKey) => `habit:${habitId}:${day}`;
export const weeklyEventId = (habitId: string, week: string) => `weekly:${habitId}:${week}`;
export const goalEventId = (goalId: string) => `goal:${goalId}`;
export const reminderEventId = (reminderId: string) => `reminder:${reminderId}`;

/**
 * Compara las metas hechas con los eventos de puntos ya registrados y devuelve
 * qué hay que añadir y qué quitar. Es idempotente: ejecutarla dos veces seguidas
 * no produce cambios la segunda vez.
 */
export function goalPointDiff(goals: Goal[], existing: PointEvent[], today: DayKey) {
  const live = goals.filter((g) => !g.deleted);
  const tree = buildTree(live);
  const have = new Map(existing.filter((e) => e.kind === 'goal' && !e.deleted).map((e) => [e.id, e]));
  const add: Array<Pick<PointEvent, 'id' | 'day' | 'kind' | 'refId' | 'label' | 'points'>> = [];
  const update: Array<Pick<PointEvent, 'id' | 'label' | 'points'>> = [];
  const wanted = new Set<string>();
  for (const g of live) {
    if (derivedStatus(g, tree) !== 'done') continue;
    const id = goalEventId(g.id);
    wanted.add(id);
    const ev = have.get(id);
    if (!ev) add.push({ id, day: today, kind: 'goal', refId: g.id, label: g.title, points: g.points });
    // Si se editan los puntos o el título de una meta ya hecha, su evento se actualiza (conserva el día).
    else if (ev.points !== g.points || ev.label !== g.title) update.push({ id, label: g.title, points: g.points });
  }
  const remove = [...have.keys()].filter((id) => !wanted.has(id));
  return { add, remove, update };
}
