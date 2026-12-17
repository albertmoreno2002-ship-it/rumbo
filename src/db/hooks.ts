import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useLiveQuery as useDexieLive } from 'dexie-react-hooks';
import { getEpoch, subscribeEpoch } from './resume';
import { db } from './db';
import { buildTree } from '../lib/progress';
import { toDayKey, type DayKey } from '../lib/dates';
import { pendingCount } from '../lib/reminders';
import type { Checklist, DayPlan, Goal, Habit, HabitLog, PointEvent, Redemption, Reminder, Review, Reward } from '../lib/types';

const EMPTY: never[] = [];

/** Como useLiveQuery, pero se vuelve a suscribir si la base se reabrió (ver resume.ts). */
export function useLiveQuery<T>(fn: () => Promise<T> | T, deps: unknown[] = []): T | undefined {
  const epoch = useSyncExternalStore(subscribeEpoch, getEpoch);
  return useDexieLive(fn, [epoch, ...deps]);
}

export function useGoals(): Goal[] {
  const rows = useLiveQuery(() => db.goals.toArray(), []);
  return useMemo(() => (rows ?? EMPTY).filter((g) => !g.deleted), [rows]);
}
export function useGoalTree() {
  const goals = useGoals();
  return useMemo(() => ({ goals, tree: buildTree(goals), byId: new Map(goals.map((g) => [g.id, g])) }), [goals]);
}
export function useHabits(): Habit[] {
  const rows = useLiveQuery(() => db.habits.toArray(), []);
  return useMemo(() => (rows ?? EMPTY).filter((h) => !h.deleted && !h.archived).sort((a, b) => a.order - b.order), [rows]);
}
export function useHabitLogs(): HabitLog[] {
  const rows = useLiveQuery(() => db.habitLogs.toArray(), []);
  return useMemo(() => (rows ?? EMPTY).filter((l) => !l.deleted), [rows]);
}
export function usePointEvents(): PointEvent[] {
  const rows = useLiveQuery(() => db.pointEvents.toArray(), []);
  return useMemo(() => (rows ?? EMPTY).filter((e) => !e.deleted), [rows]);
}
export function useReminders(): Reminder[] {
  const rows = useLiveQuery(() => db.reminders.toArray(), []);
  return useMemo(() => (rows ?? EMPTY).filter((r) => !r.deleted), [rows]);
}
export function useReviews(): Review[] {
  const rows = useLiveQuery(() => db.reviews.toArray(), []);
  return useMemo(() => (rows ?? EMPTY).filter((r) => !r.deleted), [rows]);
}
export function useRewards(): Reward[] {
  const rows = useLiveQuery(() => db.rewards.toArray(), []);
  return useMemo(() => (rows ?? EMPTY).filter((r) => !r.deleted).sort((a, b) => a.cost - b.cost || a.createdAt - b.createdAt), [rows]);
}
export function useRedemptions(): Redemption[] {
  const rows = useLiveQuery(() => db.redemptions.toArray(), []);
  return useMemo(() => (rows ?? EMPTY).filter((r) => !r.deleted).sort((a, b) => b.createdAt - a.createdAt), [rows]);
}
export function useDayPlan(day: DayKey): DayPlan | undefined {
  return useLiveQuery(() => db.dayPlans.get(day), [day]);
}

export function useSetting<T>(key: string, fallback: T): T {
  const row = useLiveQuery(() => db.settings.get(key), [key]);
  return row && !row.deleted ? (row.value as T) : fallback;
}

/** Reloj que se actualiza cada `ms` (por defecto 20 s). */
export function useNow(ms = 20_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    const vis = () => document.visibilityState === 'visible' && setNow(Date.now());
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [ms]);
  return now;
}

export const useToday = (): DayKey => toDayKey(new Date(useNow()));

export function usePending() {
  const reminders = useReminders();
  const now = useNow();
  return useMemo(() => pendingCount(reminders, now), [reminders, now]);
}

/** Listas de pendientes de un día. */
export function useChecklists(day: DayKey): Checklist[] {
  const rows = useLiveQuery(() => db.checklists.where('day').equals(day).toArray(), [day]);
  return useMemo(() => (rows ?? EMPTY).filter((c) => !c.deleted), [rows]);
}
