import { weekKey, type DayKey } from './dates';
import { dailyStreak, weeklyStreak, type Streak } from './streaks';
import type { Habit, HabitLog } from './types';

/** Racha actual y mejor racha por hábito (diarios: días; semanales: semanas). */
export function habitStreaks(habits: Habit[], logs: HabitLog[], today: DayKey): Map<string, Streak> {
  const byHabit = new Map<string, string[]>();
  for (const l of logs) {
    if (l.deleted || !l.done) continue;
    const arr = byHabit.get(l.habitId) ?? [];
    arr.push(l.period);
    byHabit.set(l.habitId, arr);
  }
  const out = new Map<string, Streak>();
  for (const h of habits) {
    const done = byHabit.get(h.id) ?? [];
    out.set(h.id, h.kind === 'daily' ? dailyStreak(done, today) : weeklyStreak(done, weekKey(today)));
  }
  return out;
}

export const doneSet = (logs: HabitLog[]) =>
  new Set(logs.filter((l) => !l.deleted && l.done).map((l) => l.id));
