import type { Goal, Priority } from './types';
import type { Reminder } from './types';
import { classify } from './reminders';

export const PRIORITIES: Priority[] = ['high', 'mid', 'low'];

export const PRIORITY_META: Record<Priority, { label: string; hint: string; rank: number }> = {
  high: { label: 'Alta', hint: 'Lo que más importa: va primero', rank: 0 },
  mid: { label: 'Media', hint: 'Importante, con calma', rank: 1 },
  low: { label: 'Baja', hint: 'Cuando haya hueco', rank: 2 },
};

/** Importancia efectiva: la propia, si no la de la madre (sube por el árbol), si no «media». */
export function effectivePriority(goal: Goal, byId: Map<string, Goal>): Priority {
  const seen = new Set<string>();
  let cur: Goal | undefined = goal;
  while (cur && !seen.has(cur.id)) {
    if (cur.priority) return cur.priority;
    seen.add(cur.id);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return 'mid';
}

/** Ordena por importancia (alta primero) y, a igualdad, por el orden manual. */
export function sortByPriority(goals: Goal[], byId: Map<string, Goal>): Goal[] {
  return [...goals].sort(
    (a, b) =>
      PRIORITY_META[effectivePriority(a, byId)].rank - PRIORITY_META[effectivePriority(b, byId)].rank ||
      a.order - b.order ||
      a.createdAt - b.createdAt,
  );
}

/** Urgencia de un recordatorio con la misma escala de color: vencido = alta, hoy = media, futuro = baja. */
export function reminderPriority(r: Reminder, now: number): Priority {
  const v = classify(r, now);
  return v === 'overdue' ? 'high' : v === 'today' ? 'mid' : 'low';
}
