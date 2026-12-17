import { db, notifyLocalChange } from './db';
import { dayKeyOfTime, toDayKey, weekKey, type DayKey } from '../lib/dates';
import {
  DEFAULT_GOAL_POINTS, DEFAULT_HABIT_POINTS, DEFAULT_REMINDER_POINTS, DEFAULT_WEEKLY_POINTS,
  goalPointDiff, habitEventId, reminderEventId, weeklyEventId,
} from '../lib/points';
import { buildTree, descendants } from '../lib/progress';
import { balance, normalizeCost } from '../lib/rewards';
import {
  completeReminder, createReminder, markNotDone, rescheduleReminder, type Result,
} from '../lib/reminders';
import type {
  Category, Checklist, ChecklistItem, DayPlan, Goal, Redemption, Reward, GoalStatus, Priority, Habit, HabitKind, HabitLog, PointEvent, Reason, Reminder, Review, Subtask,
} from '../lib/types';
import type { Horizon } from '../lib/dates';
import { DEFAULT_LIST_TITLE, MAX_SLOTS, cleanText, getSlots, mergePending, pendingItems, slotsPatch } from '../lib/slots';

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
  measure?: string;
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
    ...(input.measure?.trim() ? { measure: input.measure.trim() } : {}),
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

/** Pone fecha a una meta que no la tenía. No es una reprogramación: no deja marca de «reprogramada». */
export async function setGoalPeriod(id: string, period: string): Promise<void> {
  await updateGoal(id, { period });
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

/**
 * Mantiene los puntos de metas coherentes con su estado (idempotente).
 * Lee metas y eventos y escribe dentro de una sola transacción: dos llamadas casi a la vez
 * ya no pueden decidir con datos viejos y dejar puntos de una meta que ya no está hecha.
 */
export async function syncGoalPoints(): Promise<void> {
  await db.transaction('rw', db.goals, db.pointEvents, async () => {
    const [goals, events] = await Promise.all([db.goals.toArray(), db.pointEvents.where('kind').equals('goal').toArray()]);
    const { add, remove, update } = goalPointDiff(goals, events, toDayKey());
    if (!add.length && !remove.length && !update.length) return;
    const t = now();
    for (const e of add) await db.pointEvents.put({ ...e, createdAt: t, updatedAt: t });
    for (const id of remove) await db.pointEvents.update(id, { deleted: true, updatedAt: t });
    for (const u of update) await db.pointEvents.update(u.id, { points: u.points, label: u.label, updatedAt: t });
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

export async function createHabit(input: { name: string; kind: HabitKind; points?: number; target?: number; icon?: string; goalId?: string | null }): Promise<Habit> {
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
    ...(input.goalId ? { goalId: input.goalId } : {}),
    createdAt: t,
    updatedAt: t,
  };
  await db.habits.add(habit);
  notifyLocalChange();
  return habit;
}

/**
 * Edita un hábito. Si cambia el objetivo semanal o los puntos, lo de ESTE periodo se
 * recalcula al momento (antes quedaba desfasado hasta el siguiente toque y el marcador
 * parecía congelado). Los periodos pasados conservan los puntos que se ganaron entonces.
 */
export async function updateHabit(id: string, patch: Partial<Habit>, day: DayKey = toDayKey()): Promise<void> {
  await db.transaction('rw', db.habits, db.habitLogs, db.pointEvents, async () => {
    await db.habits.update(id, { ...patch, updatedAt: now() });
    const habit = await db.habits.get(id);
    if (!habit) return;
    const period = habit.kind === 'weekly' ? weekKey(day) : day;
    const eventId = habit.kind === 'weekly' ? weeklyEventId(id, period) : habitEventId(id, period);
    const log = await db.habitLogs.get(`${id}:${period}`);
    if (log && habit.kind === 'weekly') {
      const done = log.count >= habit.target;
      if (done !== log.done) {
        await db.habitLogs.put({ ...log, done, updatedAt: now() });
        if (done) await putEvent({ id: eventId, day, kind: 'weekly', refId: id, label: habit.name, points: habit.points });
        else await removeEvent(eventId);
        return;
      }
    }
    const ev = await db.pointEvents.get(eventId);
    if (ev && !ev.deleted && (ev.points !== habit.points || ev.label !== habit.name)) {
      await db.pointEvents.update(eventId, { points: habit.points, label: habit.name, updatedAt: now() });
    }
  });
  notifyLocalChange();
}

/**
 * Hábito diario: marca / desmarca el día. Devuelve los puntos ganados (0 si se desmarcó).
 * Leer y escribir van en UNA transacción: si dos toques llegan seguidos, el segundo ve el
 * resultado del primero (antes leían el mismo estado y el segundo toque se perdía).
 */
export async function toggleDailyHabit(habitId: string, day: DayKey = toDayKey()): Promise<number> {
  const earned = await db.transaction('rw', db.habits, db.habitLogs, db.pointEvents, async () => {
    const habit = await db.habits.get(habitId);
    if (!habit) return 0;
    const id = `${habitId}:${day}`;
    const log = await db.habitLogs.get(id);
    const done = !(log?.done ?? false);
    const t = now();
    await db.habitLogs.put({ id, habitId, period: day, count: done ? 1 : 0, done, createdAt: log?.createdAt ?? t, updatedAt: t });
    if (done) await putEvent({ id: habitEventId(habitId, day), day, kind: 'habit', refId: habitId, label: habit.name, points: habit.points });
    else await removeEvent(habitEventId(habitId, day));
    return done ? habit.points : 0;
  });
  notifyLocalChange();
  return earned;
}

/** Meta semanal: suma o resta una vez. Los puntos se dan al llegar al objetivo. También atómica. */
export async function bumpWeeklyHabit(habitId: string, delta: 1 | -1, day: DayKey = toDayKey()): Promise<{ points: number; reached: boolean }> {
  const res = await db.transaction('rw', db.habits, db.habitLogs, db.pointEvents, async () => {
    const habit = await db.habits.get(habitId);
    if (!habit) return { points: 0, reached: false };
    const wk = weekKey(day);
    const id = `${habitId}:${wk}`;
    const log = await db.habitLogs.get(id);
    const count = Math.max(0, (log?.count ?? 0) + delta);
    const done = count >= habit.target;
    const wasDone = log?.done ?? false;
    const t = now();
    await db.habitLogs.put({ id, habitId, period: wk, count, done, createdAt: log?.createdAt ?? t, updatedAt: t });
    if (done && !wasDone) await putEvent({ id: weeklyEventId(habitId, wk), day, kind: 'weekly', refId: habitId, label: habit.name, points: habit.points });
    if (!done && wasDone) await removeEvent(weeklyEventId(habitId, wk));
    return { points: done && !wasDone ? habit.points : 0, reached: done && !wasDone };
  });
  notifyLocalChange();
  return res;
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

// ───────────────────────── Recompensas ─────────────────────────

export async function createReward(input: { name: string; cost: number }): Promise<Reward> {
  const name = input.name.trim();
  const cost = normalizeCost(input.cost);
  if (!name) throw new Error('Ponle un nombre a la recompensa.');
  if (!cost) throw new Error('El coste debe ser un número de puntos mayor que 0.');
  const t = now();
  const reward: Reward = { id: newId(), name, cost, createdAt: t, updatedAt: t };
  await db.rewards.add(reward);
  notifyLocalChange();
  return reward;
}

export async function updateReward(id: string, patch: { name?: string; cost?: number }): Promise<void> {
  const next: Partial<Reward> = {};
  if (patch.name !== undefined) {
    if (!patch.name.trim()) throw new Error('Ponle un nombre a la recompensa.');
    next.name = patch.name.trim();
  }
  if (patch.cost !== undefined) {
    const cost = normalizeCost(patch.cost);
    if (!cost) throw new Error('El coste debe ser un número de puntos mayor que 0.');
    next.cost = cost;
  }
  await db.rewards.update(id, { ...next, updatedAt: now() });
  notifyLocalChange();
}

/** Borrado lógico: los canjes ya hechos conservan su nombre y coste. */
export async function deleteReward(id: string): Promise<void> {
  await db.rewards.update(id, { deleted: true, updatedAt: now() });
  notifyLocalChange();
}

export type RedeemResult =
  | { ok: true; redemption: Redemption }
  | { ok: false; reason: 'missing' }
  | { ok: false; reason: 'insufficient'; missing: number };

/**
 * Canjea una recompensa. Todo ocurre en una transacción: se lee el saldo y se escribe el canje
 * sin que otro toque pueda colarse (dos canjes seguidos no gastan puntos que no hay).
 * No toca los eventos de puntos: el total histórico y el nivel se mantienen.
 */
export async function redeemReward(rewardId: string, day: DayKey = toDayKey()): Promise<RedeemResult> {
  const res = await db.transaction('rw', db.rewards, db.redemptions, db.pointEvents, async (): Promise<RedeemResult> => {
    const reward = await db.rewards.get(rewardId);
    if (!reward || reward.deleted) return { ok: false, reason: 'missing' };
    const bal = balance(await db.pointEvents.toArray(), await db.redemptions.toArray());
    if (bal.available < reward.cost) return { ok: false, reason: 'insufficient', missing: reward.cost - bal.available };
    const t = now();
    const redemption: Redemption = { id: newId(), rewardId, label: reward.name, cost: reward.cost, day, createdAt: t, updatedAt: t };
    await db.redemptions.add(redemption);
    return { ok: true, redemption };
  });
  if (res.ok) notifyLocalChange();
  return res;
}

/** Deshace un canje: los puntos vuelven a estar disponibles. */
export async function undoRedemption(id: string): Promise<void> {
  await db.redemptions.update(id, { deleted: true, updatedAt: now() });
  notifyLocalChange();
}

// ───────────────────────── Prioridades del día y listas de pendientes ─────────────────────────
// Las listas NO tocan los puntos: aquí no se llama a ningún evento de puntos.

const PLAN_TABLES = () => [db.dayPlans, db.checklists] as const;

/** Añade una prioridad (meta enlazada o nota). Devuelve false si ya hay 3. */
export async function addPrioritySlot(day: DayKey, slot: { kind: 'goal' | 'note'; text: string; ref?: string | null }): Promise<boolean> {
  const text = cleanText(slot.text);
  if (!text) return false;
  const ok = await db.transaction('rw', db.dayPlans, async () => {
    const cur = (await db.dayPlans.get(day)) ?? emptyPlan(day);
    const slots = getSlots(cur);
    if (slots.length >= MAX_SLOTS) return false;
    slots.push({ kind: slot.kind, text, ref: slot.kind === 'goal' ? slot.ref ?? null : null, done: false });
    await db.dayPlans.put({ ...cur, ...slotsPatch(slots), id: day, updatedAt: now() });
    return true;
  });
  if (ok) notifyLocalChange();
  return ok;
}

/** Crea una lista vacía como prioridad nueva. Devuelve su id (o null si ya hay 3 prioridades). */
export async function addListSlot(day: DayKey, title = ''): Promise<string | null> {
  const id = newId();
  const ok = await db.transaction('rw', PLAN_TABLES(), async () => {
    const cur = (await db.dayPlans.get(day)) ?? emptyPlan(day);
    const slots = getSlots(cur);
    if (slots.length >= MAX_SLOTS) return false;
    const t = now();
    const name = cleanText(title) || DEFAULT_LIST_TITLE;
    await db.checklists.put({ id, day, title: name, items: [], createdAt: t, updatedAt: t });
    slots.push({ kind: 'list', text: name, ref: id, done: false });
    await db.dayPlans.put({ ...cur, ...slotsPatch(slots), id: day, updatedAt: t });
    return true;
  });
  if (!ok) return null;
  notifyLocalChange();
  return id;
}

/** Quita una prioridad. Si era una lista, la lista se borra (borrado lógico, para que también se sincronice). */
export async function removePrioritySlot(day: DayKey, index: number): Promise<void> {
  await db.transaction('rw', PLAN_TABLES(), async () => {
    const cur = await db.dayPlans.get(day);
    if (!cur) return;
    const slots = getSlots(cur);
    const gone = slots[index];
    if (!gone) return;
    if (gone.kind === 'list' && gone.ref) await db.checklists.update(gone.ref, { deleted: true, updatedAt: now() });
    slots.splice(index, 1);
    await db.dayPlans.put({ ...cur, ...slotsPatch(slots), id: day, updatedAt: now() });
  });
  notifyLocalChange();
}

/** Marca o desmarca una prioridad que no es lista. Devuelve el nuevo estado. */
export async function togglePrioritySlot(day: DayKey, index: number): Promise<boolean> {
  let state = false;
  await db.transaction('rw', db.dayPlans, async () => {
    const cur = await db.dayPlans.get(day);
    if (!cur) return;
    const slots = getSlots(cur);
    if (!slots[index]) return;
    slots[index] = { ...slots[index], done: !slots[index].done };
    state = slots[index].done;
    await db.dayPlans.put({ ...cur, ...slotsPatch(slots), id: day, updatedAt: now() });
  });
  notifyLocalChange();
  return state;
}

/** Cambia una lista (pendientes y/o nombre). `fn` recibe los pendientes y devuelve los nuevos. */
export async function updateChecklist(id: string, fn: (items: ChecklistItem[]) => ChecklistItem[], title?: string): Promise<void> {
  await db.transaction('rw', PLAN_TABLES(), async () => {
    const cur = await db.checklists.get(id);
    if (!cur || cur.deleted) return;
    const name = title === undefined ? cur.title : cleanText(title) || DEFAULT_LIST_TITLE;
    await db.checklists.put({ ...cur, title: name, items: fn(cur.items), updatedAt: now() });
    if (name !== cur.title) {
      // El plan guarda también el nombre (lo leen las ideas de prioridades).
      const plan = await db.dayPlans.get(cur.day);
      if (plan) {
        const slots = getSlots(plan).map((s) => (s.kind === 'list' && s.ref === id ? { ...s, text: name } : s));
        await db.dayPlans.put({ ...plan, ...slotsPatch(slots), updatedAt: now() });
      }
    }
  });
  notifyLocalChange();
}

/**
 * Cierre: copia los pendientes sin marcar de las listas de `day` a las de `nextDay`.
 * Cada lista va a la de mañana con el mismo nombre; si no existe se crea (si hay hueco entre las 3 prioridades;
 * si no, se añade a la primera lista de mañana). Los pendientes que ya estén no se repiten. Nada se borra de hoy.
 */
export async function passPendingToTomorrow(day: DayKey, nextDay: DayKey): Promise<number> {
  let moved = 0;
  await db.transaction('rw', PLAN_TABLES(), async () => {
    const todayPlan = await db.dayPlans.get(day);
    if (!todayPlan) return;
    const sources: Checklist[] = [];
    for (const s of getSlots(todayPlan)) {
      if (s.kind !== 'list' || !s.ref) continue;
      const c = await db.checklists.get(s.ref);
      if (c && !c.deleted && pendingItems(c.items).length) sources.push(c);
    }
    if (!sources.length) return;
    let plan = (await db.dayPlans.get(nextDay)) ?? emptyPlan(nextDay);
    for (const src of sources) {
      const slots = getSlots(plan);
      const lists: Checklist[] = [];
      for (const s of slots) if (s.kind === 'list' && s.ref) { const c = await db.checklists.get(s.ref); if (c && !c.deleted) lists.push(c); }
      let target = lists.find((c) => c.title.toLowerCase() === src.title.toLowerCase());
      const t = now();
      if (!target && slots.length < MAX_SLOTS) {
        target = { id: newId(), day: nextDay, title: src.title, items: [], createdAt: t, updatedAt: t };
        slots.push({ kind: 'list', text: target.title, ref: target.id, done: false });
        plan = { ...plan, ...slotsPatch(slots), id: nextDay, updatedAt: t };
      }
      target ??= lists[0];
      if (!target) continue; // mañana ya tiene 3 prioridades y ninguna es una lista: no hay dónde ponerlos
      const before = target.items.length;
      const items = mergePending(target.items, pendingItems(src.items), newId);
      moved += items.length - before;
      await db.checklists.put({ ...target, items, updatedAt: t });
    }
    await db.dayPlans.put({ ...plan, id: nextDay, updatedAt: now() });
  });
  if (moved) notifyLocalChange();
  return moved;
}
