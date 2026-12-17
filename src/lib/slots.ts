import type { ChecklistItem, DayPlan, PrioKind } from './types';

export const MAX_SLOTS = 3;
export const DEFAULT_LIST_TITLE = 'Lista';

/** Una prioridad del día, ya con su tipo. */
export interface Slot {
  kind: PrioKind;
  /** Meta: su título al enlazarla · Lista: su nombre · Nota: el texto. */
  text: string;
  /** goalId (meta) o checklistId (lista); null en las notas. */
  ref: string | null;
  done: boolean;
}

/** Lee las prioridades de un plan. Los planes antiguos (solo textos) se leen como notas: no se pierde nada. */
export function getSlots(plan: Pick<DayPlan, 'priorities' | 'prioDone' | 'prioKinds' | 'prioRefs'> | undefined): Slot[] {
  if (!plan) return [];
  return plan.priorities.map((text, i) => ({
    kind: plan.prioKinds?.[i] ?? 'note',
    text,
    ref: plan.prioRefs?.[i] ?? null,
    done: plan.prioDone[i] ?? false,
  }));
}

/** Lo contrario: las cuatro listas paralelas que se guardan en el plan. */
export function slotsPatch(slots: Slot[]): Pick<DayPlan, 'priorities' | 'prioDone' | 'prioKinds' | 'prioRefs'> {
  const list = slots.slice(0, MAX_SLOTS);
  return {
    priorities: list.map((s) => s.text),
    prioDone: list.map((s) => s.done),
    prioKinds: list.map((s) => s.kind),
    prioRefs: list.map((s) => s.ref),
  };
}

// ───────────────────────── Listas de pendientes (lógica pura) ─────────────────────────

export interface ListProgress { done: number; total: number; label: string; complete: boolean }

/** «2 de 5 listos». */
export function listProgress(items: ChecklistItem[]): ListProgress {
  const total = items.length;
  const done = items.filter((i) => i.done).length;
  return { done, total, label: `${done} de ${total} listos`, complete: total > 0 && done === total };
}

export const cleanText = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 120);

/** Añade un pendiente al final. Un texto vacío no añade nada. */
export function addItem(items: ChecklistItem[], text: string, id: string): ChecklistItem[] {
  const t = cleanText(text);
  return t ? [...items, { id, text: t, done: false }] : items;
}

export const toggleItem = (items: ChecklistItem[], id: string): ChecklistItem[] =>
  items.map((i) => (i.id === id ? { ...i, done: !i.done } : i));

/** Edita el texto de un pendiente; si queda vacío, no cambia. */
export function editItem(items: ChecklistItem[], id: string, text: string): ChecklistItem[] {
  const t = cleanText(text);
  return t ? items.map((i) => (i.id === id ? { ...i, text: t } : i)) : items;
}

export const removeItem = (items: ChecklistItem[], id: string): ChecklistItem[] => items.filter((i) => i.id !== id);

/** Sube (-1) o baja (+1) un pendiente una posición. */
export function moveItem(items: ChecklistItem[], id: string, delta: -1 | 1): ChecklistItem[] {
  const from = items.findIndex((i) => i.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= items.length) return items;
  const out = [...items];
  [out[from], out[to]] = [out[to], out[from]];
  return out;
}

export const pendingItems = (items: ChecklistItem[]): ChecklistItem[] => items.filter((i) => !i.done);

/** Copia los pendientes sin marcar al final de `target`, sin repetir los que ya estén (mismo texto, sin marcar). */
export function mergePending(target: ChecklistItem[], pending: ChecklistItem[], newId: () => string): ChecklistItem[] {
  const have = new Set(target.filter((i) => !i.done).map((i) => i.text.toLowerCase()));
  const add = pending.filter((i) => !have.has(i.text.toLowerCase())).map((i) => ({ id: newId(), text: i.text, done: false }));
  return [...target, ...add];
}
