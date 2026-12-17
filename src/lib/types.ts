import type { DayKey, Horizon } from './dates';

export interface Base {
  id: string;
  createdAt: number;
  updatedAt: number;
  /** Borrado lógico: permite que el borrado se sincronice entre dispositivos. */
  deleted?: boolean;
}

export type GoalStatus = 'pending' | 'doing' | 'done' | 'rescheduled';

export const CATEGORIES = ['viajes', 'creatividad', 'negocio', 'dinero', 'hogar', 'salud', 'idiomas'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export type Priority = 'high' | 'mid' | 'low';

export interface Goal extends Base {
  title: string;
  why: string;
  horizon: Horizon;
  /** 2027 · 2027-03 · 2027-W12 · 2026-12-17 */
  period: string;
  parentId: string | null;
  category: Category;
  points: number;
  /** Progreso manual 0-100; solo cuenta si la meta no tiene hijas ni subtareas. */
  manualProgress: number;
  status: GoalStatus;
  subtasks: Subtask[];
  order: number;
  /** Importancia. Si falta, hereda la de la meta madre; sin madre, «media». */
  priority?: Priority;
  rescheduledFrom?: string | null;
  /** «¿Cómo sé que lo logré?»: criterio medible, opcional. */
  measure?: string;
}

export type HabitKind = 'daily' | 'weekly';

export interface Habit extends Base {
  name: string;
  kind: HabitKind;
  points: number;
  /** Veces por semana (solo semanales). */
  target: number;
  icon: string;
  order: number;
  /** Si existe, el hábito se muestra dentro de una tarjeta de grupo (p. ej. «Orden y espacios»). */
  group?: string;
  /** Meta (normalmente mensual) a la que contribuye una meta semanal. */
  goalId?: string | null;
  archived?: boolean;
}

export interface HabitLog extends Base {
  habitId: string;
  /** DayKey para diarios, WeekKey para semanales. */
  period: string;
  count: number;
  done: boolean;
}

export type PointKind = 'habit' | 'weekly' | 'goal' | 'reminder';

export interface PointEvent extends Base {
  day: DayKey;
  kind: PointKind;
  refId: string;
  label: string;
  points: number;
}

export const REASONS = ['sin_tiempo', 'cansancio', 'olvido', 'sin_claridad', 'otra_cosa'] as const;
export type Reason = (typeof REASONS)[number];

export const REASON_LABEL: Record<Reason, string> = {
  sin_tiempo: 'Sin tiempo',
  cansancio: 'Cansancio',
  olvido: 'Se me olvidó',
  sin_claridad: 'No tenía claro qué hacer',
  otra_cosa: 'Otra cosa',
};

/** Premio que define la persona y que puede canjear con sus puntos. */
export interface Reward extends Base {
  name: string;
  /** Puntos que cuesta (entero ≥ 1). */
  cost: number;
}

/** Un canje: gasta puntos disponibles pero NO resta del total histórico. */
export interface Redemption extends Base {
  rewardId: string;
  /** Nombre y coste al momento del canje (la recompensa puede cambiar o borrarse después). */
  label: string;
  cost: number;
  day: DayKey;
}

export type ReminderStatus = 'open' | 'done' | 'notdone';

export interface ReminderEvent {
  at: number;
  action: 'created' | 'rescheduled' | 'done' | 'notdone';
  from?: number;
  to?: number;
  reason?: Reason;
}

export interface Reminder extends Base {
  title: string;
  goalId: string | null;
  dueAt: number;
  status: ReminderStatus;
  points: number;
  reason?: Reason;
  reasonNote?: string;
  closedAt?: number;
  history: ReminderEvent[];
}

/** Qué es cada prioridad: una meta enlazada, una lista de pendientes o una nota corta. */
export type PrioKind = 'goal' | 'list' | 'note';

export interface DayPlan extends Base {
  /** = DayKey */
  priorities: string[];
  /** Una marca por prioridad (misma posición). */
  prioDone: boolean[];
  /** Tipo de cada prioridad (misma posición). Si falta, todas son notas: así siguen valiendo los planes antiguos. */
  prioKinds?: PrioKind[];
  /** Meta enlazada (goalId) o lista (checklistId) de cada prioridad; null en las notas. */
  prioRefs?: Array<string | null>;
  intention: string;
  mainGoalId: string | null;
  wake: { water: boolean; light: boolean; clothes: boolean; step: boolean };
  startedAt?: number;
  closedAt?: number;
}

export interface Review extends Base {
  kind: 'week' | 'month';
  period: string;
  done: string;
  notDone: string;
  why: string;
  adjust: string;
}

export interface Setting {
  key: string;
  value: unknown;
  updatedAt: number;
  deleted?: boolean;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

/** Lista de pendientes de un día, colgada de una prioridad. No da ni quita puntos. */
export interface Checklist extends Base {
  /** DayKey del día al que pertenece. */
  day: string;
  title: string;
  /** El orden del array es el orden en pantalla. */
  items: ChecklistItem[];
}
