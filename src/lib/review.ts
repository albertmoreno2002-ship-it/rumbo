import { monthDays, weekDays, type Horizon } from './dates';
import { dayKeyOfTime } from './dates';
import { buildTree, goalProgress } from './progress';
import { topReasons } from './reasons';
import { REASON_LABEL, type Goal, type HabitLog, type PointEvent, type Reminder } from './types';

export type ReviewKind = 'week' | 'month';

export function daysOfPeriod(kind: ReviewKind, period: string): string[] {
  return kind === 'week' ? weekDays(period) : monthDays(period);
}

export interface ReviewStats {
  points: number;
  habitDays: number;
  weeklyReached: number;
  remindersDone: number;
  remindersNotDone: number;
  topReason: string | null;
  goals: Array<{ id: string; title: string; progress: number }>;
}

/** Datos del periodo para rellenar las preguntas del repaso. */
export function reviewStats(
  kind: ReviewKind,
  period: string,
  data: { events: PointEvent[]; logs: HabitLog[]; reminders: Reminder[]; goals: Goal[] },
): ReviewStats {
  const days = new Set(daysOfPeriod(kind, period));
  const inPeriod = (d: string) => days.has(d);
  const events = data.events.filter((e) => !e.deleted && inPeriod(e.day));
  const reminders = data.reminders.filter((r) => !r.deleted && r.closedAt && inPeriod(dayKeyOfTime(r.dueAt)));
  const tree = buildTree(data.goals);
  const horizon: Horizon = kind;
  const goals = data.goals
    .filter((g) => !g.deleted && g.horizon === horizon && g.period === period)
    .map((g) => ({ id: g.id, title: g.title, progress: goalProgress(g, tree) }));
  const top = topReasons(reminders.filter((r) => r.status === 'notdone'))[0];
  return {
    points: events.reduce((a, e) => a + e.points, 0),
    habitDays: events.filter((e) => e.kind === 'habit').length,
    weeklyReached: events.filter((e) => e.kind === 'weekly').length,
    remindersDone: reminders.filter((r) => r.status === 'done').length,
    remindersNotDone: reminders.filter((r) => r.status === 'notdone').length,
    topReason: top ? REASON_LABEL[top.reason] : null,
    goals,
  };
}
