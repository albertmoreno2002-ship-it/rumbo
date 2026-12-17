import { weekKey } from './dates';
import { pct as pctLabel } from './format';
import { dueDay } from './reminders';
import { REASON_LABEL, REASONS, type Goal, type Reason, type Reminder } from './types';

export interface ReasonCount {
  reason: Reason;
  count: number;
  pct: number;
}

export function notDoneOf(reminders: Reminder[]): Reminder[] {
  return reminders.filter((r) => !r.deleted && r.status === 'notdone' && r.reason);
}

export function topReasons(reminders: Reminder[]): ReasonCount[] {
  const list = notDoneOf(reminders);
  const counts = new Map<Reason, number>();
  for (const r of list) counts.set(r.reason!, (counts.get(r.reason!) ?? 0) + 1);
  return REASONS.filter((k) => counts.has(k))
    .map((reason) => ({ reason, count: counts.get(reason)!, pct: counts.get(reason)! / list.length }))
    .sort((a, b) => b.count - a.count || REASONS.indexOf(a.reason) - REASONS.indexOf(b.reason));
}

export interface WeekGroup {
  week: string;
  total: number;
  goals: Array<{ goalId: string | null; goalTitle: string; items: Reminder[] }>;
}

/** Semana (más reciente primero) → meta → recordatorios no hechos. */
export function groupByWeekAndGoal(reminders: Reminder[], goals: Goal[]): WeekGroup[] {
  const titles = new Map(goals.map((g) => [g.id, g.title]));
  const weeks = new Map<string, Map<string | null, Reminder[]>>();
  for (const r of notDoneOf(reminders)) {
    const wk = weekKey(dueDay(r));
    const byGoal = weeks.get(wk) ?? new Map();
    const arr = byGoal.get(r.goalId) ?? [];
    arr.push(r);
    byGoal.set(r.goalId, arr);
    weeks.set(wk, byGoal);
  }
  return [...weeks.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([week, byGoal]) => {
      const goalsOut = [...byGoal.entries()].map(([goalId, items]) => ({
        goalId,
        goalTitle: goalId ? (titles.get(goalId) ?? 'Meta eliminada') : 'Sin meta asociada',
        items: items.sort((a, b) => b.dueAt - a.dueAt),
      }));
      goalsOut.sort((a, b) => b.items.length - a.items.length);
      return { week, total: goalsOut.reduce((s, g) => s + g.items.length, 0), goals: goalsOut };
    });
}

const ADVICE: Record<Reason, string> = {
  sin_tiempo: 'Prueba a bloquear una hora fija en tu agenda o a reducir la tarea a una versión de 10 minutos.',
  cansancio: 'Mira si estás durmiendo lo suficiente y mueve lo importante a tu mejor momento del día.',
  olvido: 'Pon el recordatorio a una hora en la que sueles tener el móvil en la mano y vincúlalo a un hábito que ya haces.',
  sin_claridad: 'Antes de cerrar el día, escribe el primer paso concreto (2 minutos) de cada prioridad.',
  otra_cosa: 'Anota en una línea qué fue esa «otra cosa»: si se repite, merece su propio hueco en la semana.',
};

/** Resumen automático en español para reflexionar. */
export function summarizeReasons(reminders: Reminder[]): string {
  const list = notDoneOf(reminders);
  if (list.length === 0) return 'Todavía no hay recordatorios marcados como «no hecho». Cuando los haya, aquí verás qué se repite.';
  const top = topReasons(reminders);
  const first = top[0];
  const tie = top.filter((t) => t.count === first.count);
  const head =
    tie.length > 1
      ? `Hay un empate entre ${tie.map((t) => `«${REASON_LABEL[t.reason].toLowerCase()}»`).join(' y ')} (${first.count} veces cada uno, de ${list.length} en total).`
      : `El motivo más frecuente es «${REASON_LABEL[first.reason].toLowerCase()}»: ${first.count} de ${list.length} (${pctLabel(first.pct * 100)}).`;
  const second = top.length > 1 && tie.length === 1 ? ` Le sigue «${REASON_LABEL[top[1].reason].toLowerCase()}» (${top[1].count}).` : '';
  return `${head}${second} ${ADVICE[first.reason]}`;
}
