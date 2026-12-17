import { db, notifyLocalChange } from './db';
import { dayKeyOfTime, toDayKey, weekKey, type DayKey } from '../lib/dates';
import {
  DEFAULT_GOAL_POINTS, DEFAULT_HABIT_POINTS, DEFAULT_REMINDER_POINTS, DEFAULT_WEEKLY_POINTS,
  goalPointDiff, habitEventId, reminderEventId, weeklyEventId,
} from '../lib/points';
import { buildTree, descendants } from '../lib/progress';
import {
  completeReminder, createReminder, markNotDone, rescheduleReminder, type Result,
} from '../lib/reminders';
import type {
  Category, DayPlan, Goal, GoalStatus, Priority, Habit, HabitKind, HabitLog, PointEvent, Reason, Reminder, Review, Subtask,
} from '../lib/types';
import type { Horizon } from '../lib/dates';

export const newId = () => crypto.randomUUID();
const now = () => Date.now();

// ───────────────────────── Metas ─────────────────────────

export interface GoalInput {
  title: string;
  why?: string;
  horizon: Horizon;
  period: string;
  parentId?: string | null;
  category?: Category;
  points?: number;
  priority?: Priority;
}

export async function createGoal(input: GoalInput): Promise<Goal> {
  const t = now();
  const goal: Goal = {
    id: newId(),
    title: input.title.trim(),
    why: input.why?.trim() ?? '',
    horizon: input.horizon,
    period: input.period,
    parentId: input.parentId ?? null,
    category: input.category ?? 'creatividad',
    points: input.points ?? DEFAULT_GOAL_POINTS[input.horizon],
    manualProgress: 0,
    status: 'pending',
    subtasks: [],
    order: t,
    ...(input.priority ? { priority: input.priority } : {}),
    createdAt: t,
    updatedAt: t,
  };
  await db.goals.add(goal);
  notifyLocalChange();
  return goal;
}

export async function updateGoal(id: string, patch: Partial<Omit<Goal, 'id' | 'createdAt'>>): Promise<void> {
  await db.goals.update(id, { ...patch, updatedAt: now() });
  await syncGoalPoints();
  notifyLocalChange();
}

/** Marca una meta hoja como hecha / pendiente. */
export async function setGoalDone(id: string, done: boolean): Promise<void> {
  const status: GoalStatus = done ? 'done' : 'pending';
  await updateGoal(id, { status, ...(done ? { manualProgress: 100 } : {}) });
}

export async function setSubtasks(id: string, subtasks: Subtask[]): Promise<void> {
  await updateGoal(id, { subtasks });
}

/** Mueve la meta a otro periodo del mismo horizonte y la marca como reprogramada. */
export async function rescheduleGoal(id: string, newPeriod: string): Promise<void> {
  const g = await db.goals.get(id);
  if (!g || g.period === newPeriod) return;
  await updateGoal(id, { period: newPeriod, status: 'rescheduled', rescheduledFrom: g.period });
}

/** Borrado lógico de la meta y de todas sus descendientes. */
export async function deleteGoal(id: string): Promise<void> {
  const all = await db.goals.toArray();
  const tree = buildTree(all);
  const ids = [id, ...descendants(id, tree).map((g) => g.id)];
  const t = now();
  await db.transaction('rw', db.goals, async () => {
    for (const gid of ids) await db.goals.update(gid, { deleted: true, updatedAt: t });
  });
  await syncGoalPoints();
  notifyLocalChange();
}

/** Mantiene los puntos de metas coherentes con su estado (idempotente). */
export async function syncGoalPoints(): Promise<void> {
  const [goals, events] = await Promise.all([db.goals.toArray(), db.pointEvents.where('kind').equals('goal').toArray()]);
  const { add, remove } = goalPointDiff(goals, events, toDayKey());
  if (!add.length && !remove.length) return;
  const t = now();
  await db.transaction('rw', db.pointEvents, async () => {
    for (const e of add) await db.pointEvents.put({ ...e, createdAt: t, updatedAt: t });
    for (const id of remove) await db.pointEvents.update(id, { deleted: true, updatedAt: t });
  });
}

// ───────────────────────── Puntos ─────────────────────────

async function putEvent(e: Omit<PointEvent, 'createdAt' | 'updatedAt' | 'deleted'>) {
  const t = now();
  await db.pointEvents.put({ ...e, createdAt: t, updatedAt: t });
}
async function removeEvent(id: string) {
  const ex = await db.pointEvents.get(id);
  if (ex && !ex.deleted) await db.pointEvents.update(id, { deleted: true, updatedAt: now() });
}

// ───────────────────────── Hábitos ─────────────────────────

export async function createHabit(input: { name: string; kind: HabitKind; points?: number; target?: number; icon?: string }): Promise<Habit> {
  const t = now();
  const count = await db.habits.count();
  const habit: Habit = {
    id: newId(),
    name: input.name.trim(),
    kind: input.kind,
    points: input.points ?? (input.kind === 'daily' ? DEFAULT_HABIT_POINTS : DEFAULT_WEEKLY_POINTS),
    target: input.kind === 'weekly' ? Math.max(1, input.target ?? 3) : 1,
    icon: input.icon ?? (input.kind === 'daily' ? 'today' : 'star'),
    order: count,
    createdAt: t,
    updatedAt: t,
  };
  await db.habits.add(habit);
  notifyLocalChange();
  return habit;
}

export async function updateHabit(id: string, patch: Partial<Habit>): Promise<void> {
  await db.habits.update(id, { ...patch, updatedAt: now() });
  notifyLocalChange();
}

/** Hábito diario: marca / desmarca el día. Devuelve los puntos ganados (0 si se desmarcó). */
export async function toggleDailyHabit(habitId: string, day: DayKey = toDayKey()): Promise<number> {
  const habit = await db.habits.get(habitId);
  if (!habit) return 0;
  const id = `${habitId}:${day}`;
  const log = await db.habitLogs.get(id);
  const done = !(log?.done ?? false);
  const t = now();
  await db.transaction('rw', db.habitLogs, db.pointEvents, async () => {
    await db.habitLogs.put({ id, habitId, period: day, count: done ? 1 : 0, done, createdAt: log?.createdAt ?? t, updatedAt: t });
    if (done) await putEvent({ id: habitEventId(habitId, day), day, kind: 'habit', refId: habitId, label: habit.name, points: habit.points });
    else await removeEvent(habitEventId(habitId, day));
  });
  notifyLocalChange();
  return done ? habit.points : 0;
}

/** Meta semanal: suma o resta una vez. Los puntos se dan al llegar al objetivo. */
export async function bumpWeeklyHabit(habitId: string, delta: 1 | -1, day: DayKey = toDayKey()): Promise<{ points: number; reached: boolean }> {
  const habit = await db.habits.get(habitId);
  if (!habit) return { points: 0, reached: false };
  const wk = weekKey(day);
  const id = `${habitId}:${wk}`;
  const log = await db.habitLogs.get(id);
  const count = Math.max(0, (log?.count ?? 0) + delta);
  const done = count >= habit.target;
  const wasDone = log?.done ?? false;
  const t = now();
  await db.transaction('rw', db.habitLogs, db.pointEvents, async () => {
    await db.habitLogs.put({ id, habitId, period: wk, count, done, createdAt: log?.createdAt ?? t, updatedAt: t });
    if (done && !wasDone) await putEvent({ id: weeklyEventId(habitId, wk), day, kind: 'weekly', refId: habitId, label: habit.name, points: habit.points });
    if (!done && wasDone) await removeEvent(weeklyEventId(habitId, wk));
  });
  notifyLocalChange();
  return { points: done && !wasDone ? habit.points : 0, reached: done && !wasDone };
}

// ───────────────────────── Recordatorios ─────────────────────────

export async function addReminder(input: { title: string; dueAt: number; goalId?: string | null; points?: number }): Promise<Result<Reminder>> {
  const res = createReminder({ id: newId(), points: DEFAULT_REMINDER_POINTS, ...input }, now());
  if (res.ok) {
    await db.reminders.add(res.value);
    notifyLocalChange();
  }
  return res;
}

async function mutateReminder(id: string, fn: (r: Reminder) => Result<Reminder>, after?: (r: Reminder) => Promise<void>): Promise<Result<Reminder>> {
  const r = await db.reminders.get(id);
  if (!r || r.deleted) return { ok: false, error: 'No se encontró el recordatorio.' };
  const res = fn(r);
  if (!res.ok) return res;
  await db.transaction('rw', db.reminders, db.pointEvents, async () => {
    await db.reminders.put(res.value);
    await after?.(res.value);
  });
  notifyLocalChange();
  return res;
}

export const completeReminderById = (id: string) =>
  mutateReminder(id, (r) => completeReminder(r, now()), (r) =>
    putEvent({ id: reminderEventId(r.id), day: dayKeyOfTime(r.closedAt ?? now()), kind: 'reminder', refId: r.id, label: r.title, points: r.points }),
  );

export const rescheduleReminderById = (id: string, newDueAt: number | null | undefined) =>
  mutateReminder(id, (r) => rescheduleReminder(r, newDueAt, now()));

export const notDoneReminderById = (id: string, reason: Reason | null | undefined, note?: string) =>
  mutateReminder(id, (r) => markNotDone(r, reason, note, now()));

export async function deleteReminder(id: string): Promise<void> {
  // Solo se borra lo que ya está cerrado o se creó por error: un abierto no se "descarta".
  const r = await db.reminders.get(id);
  if (!r || r.status === 'open') return;
  await db.reminders.update(id, { deleted: true, updatedAt: now() });
  await removeEvent(reminderEventId(id));
  notifyLocalChange();
}

// ───────────────────────── Plan del día y repasos ─────────────────────────

export const emptyPlan = (day: DayKey): DayPlan => ({
  id: day,
  priorities: [],
  prioDone: [],
  intention: '',
  mainGoalId: null,
  wake: { water: false, light: false, clothes: false, step: false },
  createdAt: now(),
  updatedAt: now(),
});

export async function saveDayPlan(day: DayKey, patch: Partial<DayPlan>): Promise<void> {
  const cur = (await db.dayPlans.get(day)) ?? emptyPlan(day);
  await db.dayPlans.put({ ...cur, ...patch, id: day, updatedAt: now() });
  notifyLocalChange();
}

export async function saveReview(kind: Review['kind'], period: string, answers: Pick<Review, 'done' | 'notDone' | 'why' | 'adjust'>): Promise<void> {
  const id = `${kind}:${period}`;
  const cur = await db.reviews.get(id);
  const t = now();
  await db.reviews.put({ id, kind, period, ...answers, createdAt: cur?.createdAt ?? t, updatedAt: t });
  notifyLocalChange();
}

// ───────────────────────── Ajustes ─────────────────────────

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value, updatedAt: now() });
  if (!key.startsWith('local:')) notifyLocalChange();
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const s = await db.settings.get(key);
  return s && !s.deleted ? (s.value as T) : fallback;
}

export type { HabitLog };
