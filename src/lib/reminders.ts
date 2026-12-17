import { dayKeyOfTime, toDayKey, type DayKey } from './dates';
import { REASONS, type Reason, type Reminder } from './types';

export type ReminderView = 'overdue' | 'today' | 'upcoming' | 'closed';

/**
 * Un recordatorio abierto cuya hora ya pasó es "vencido": no desaparece solo,
 * solo se cierra con completar, reprogramar o "no hecho" + motivo.
 */
export function classify(r: Reminder, now: number): ReminderView {
  if (r.status !== 'open') return 'closed';
  if (r.dueAt <= now) return 'overdue';
  return dayKeyOfTime(r.dueAt) === toDayKey(new Date(now)) ? 'today' : 'upcoming';
}

/** Pendientes que cuentan para la insignia: vencidos + los de hoy aún abiertos. */
export function pendingCount(reminders: Reminder[], now: number): number {
  return reminders.filter((r) => {
    if (r.deleted) return false;
    const v = classify(r, now);
    return v === 'overdue' || v === 'today';
  }).length;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export function createReminder(
  input: { id: string; title: string; dueAt: number; goalId?: string | null; points: number },
  now: number,
): Result<Reminder> {
  const title = input.title.trim();
  if (!title) return { ok: false, error: 'Falta el título.' };
  if (!Number.isFinite(input.dueAt)) return { ok: false, error: 'Falta la fecha y hora.' };
  return {
    ok: true,
    value: {
      id: input.id,
      title,
      goalId: input.goalId ?? null,
      dueAt: input.dueAt,
      status: 'open',
      points: input.points,
      createdAt: now,
      updatedAt: now,
      history: [{ at: now, action: 'created', to: input.dueAt }],
    },
  };
}

export function completeReminder(r: Reminder, now: number): Result<Reminder> {
  if (r.status !== 'open') return { ok: false, error: 'Este recordatorio ya está cerrado.' };
  return {
    ok: true,
    value: { ...r, status: 'done', closedAt: now, updatedAt: now, history: [...r.history, { at: now, action: 'done' }] },
  };
}

/** Reprogramar exige una fecha y hora nuevas, siempre en el futuro. */
export function rescheduleReminder(r: Reminder, newDueAt: number | null | undefined, now: number): Result<Reminder> {
  if (r.status !== 'open') return { ok: false, error: 'Este recordatorio ya está cerrado.' };
  if (newDueAt == null || !Number.isFinite(newDueAt)) return { ok: false, error: 'Elige una fecha y una hora nuevas.' };
  if (newDueAt <= now) return { ok: false, error: 'La nueva hora tiene que ser futura.' };
  return {
    ok: true,
    value: {
      ...r,
      dueAt: newDueAt,
      updatedAt: now,
      history: [...r.history, { at: now, action: 'rescheduled', from: r.dueAt, to: newDueAt }],
    },
  };
}

/** "No hecho" exige un motivo de la lista; la nota es opcional. */
export function markNotDone(r: Reminder, reason: Reason | null | undefined, note: string | undefined, now: number): Result<Reminder> {
  if (r.status !== 'open') return { ok: false, error: 'Este recordatorio ya está cerrado.' };
  if (!reason || !REASONS.includes(reason)) return { ok: false, error: 'Elige un motivo.' };
  const trimmed = note?.trim();
  return {
    ok: true,
    value: {
      ...r,
      status: 'notdone',
      reason,
      reasonNote: trimmed ? trimmed : undefined,
      closedAt: now,
      updatedAt: now,
      history: [...r.history, { at: now, action: 'notdone', reason }],
    },
  };
}

export const rescheduleCount = (r: Reminder) => r.history.filter((h) => h.action === 'rescheduled').length;

/** Día en que "tocaba" hacerlo (para agrupar el recuento). */
export const dueDay = (r: Reminder): DayKey => dayKeyOfTime(r.dueAt);
