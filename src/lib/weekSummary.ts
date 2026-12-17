import { dayKeyOfTime, weekDays, type WeekKey } from './dates';
import { goalProgress, type GoalTree } from './progress';
import type { Goal, Habit, HabitLog, Reminder } from './types';

export interface WeekSummary {
  /** Metas de la semana: las metas semanales y los hábitos semanales con objetivo de veces. */
  total: number;
  done: number;
  /** Recordatorios (no borrados) con fecha dentro de la semana. */
  reminders: number;
}

/** Cuenta lo cumplido de la semana: metas semanales al 100 % y hábitos semanales que alcanzaron su objetivo. */
export function weekSummary(week: WeekKey, input: { goals: Goal[]; tree: GoalTree; habits: Habit[]; logs: HabitLog[]; reminders: Reminder[] }): WeekSummary {
  const goals = input.goals.filter((g) => !g.deleted && g.horizon === 'week' && g.period === week);
  const habits = input.habits.filter((h) => !h.deleted && h.kind === 'weekly');
  const counts = new Map(input.logs.filter((l) => l.period === week).map((l) => [l.habitId, l.count]));
  const days = new Set(weekDays(week));
  const reminders = input.reminders.filter((r) => !r.deleted && days.has(dayKeyOfTime(r.dueAt))).length;
  const done = goals.filter((g) => goalProgress(g, input.tree) >= 100).length + habits.filter((h) => (counts.get(h.id) ?? 0) >= h.target).length;
  return { total: goals.length + habits.length, done, reminders };
}

/** Frase de resumen de la semana. Solo dice «Aún no hay metas…» si de verdad no hay metas ni recordatorios. */
export function weekSummaryText(s: WeekSummary, current = true): string {
  const when = current ? 'esta semana' : 'en la semana';
  if (s.total > 0) return `${s.done} de ${s.total} metas cumplidas ${when}`;
  if (s.reminders > 0) return `Sin metas semanales; ${s.reminders === 1 ? '1 recordatorio' : `${s.reminders} recordatorios`} ${when}`;
  return 'Aún no hay metas en este periodo';
}
