import { addDays, shiftWeek, type DayKey, type WeekKey } from './dates';

export interface Streak {
  current: number;
  best: number;
}

function compute(done: Set<string>, now: string, prev: (k: string) => string, ordered: string[]): Streak {
  // La racha actual no se rompe hasta que termina el periodo en curso:
  // si hoy aún no está hecho, se cuenta desde ayer.
  let cur = done.has(now) ? now : prev(now);
  let current = 0;
  while (done.has(cur)) {
    current++;
    cur = prev(cur);
  }
  let best = 0;
  let run = 0;
  let last: string | null = null;
  for (const k of ordered) {
    run = last !== null && prev(k) === last ? run + 1 : 1;
    best = Math.max(best, run);
    last = k;
  }
  return { current, best };
}

export function dailyStreak(doneDays: Iterable<DayKey>, today: DayKey): Streak {
  const set = new Set(doneDays);
  return compute(set, today, (k) => addDays(k, -1), [...set].sort());
}

export function weeklyStreak(doneWeeks: Iterable<WeekKey>, thisWeek: WeekKey): Streak {
  const set = new Set(doneWeeks);
  return compute(set, thisWeek, (k) => shiftWeek(k, -1), [...set].sort());
}
