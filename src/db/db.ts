import Dexie, { type Table } from 'dexie';
import type { DayPlan, Goal, Habit, HabitLog, PointEvent, Redemption, Reminder, Review, Reward, Setting } from '../lib/types';

export class RumboDB extends Dexie {
  goals!: Table<Goal, string>;
  habits!: Table<Habit, string>;
  habitLogs!: Table<HabitLog, string>;
  pointEvents!: Table<PointEvent, string>;
  reminders!: Table<Reminder, string>;
  dayPlans!: Table<DayPlan, string>;
  reviews!: Table<Review, string>;
  settings!: Table<Setting, string>;
  rewards!: Table<Reward, string>;
  redemptions!: Table<Redemption, string>;

  constructor(name = 'rumbo') {
    super(name);
    // Solo se indexa lo que se consulta. Los booleanos no se indexan (IndexedDB no lo permite).
    this.version(1).stores({
      goals: 'id, parentId, horizon, period, updatedAt',
      habits: 'id, kind, updatedAt',
      habitLogs: 'id, habitId, period, updatedAt',
      pointEvents: 'id, day, kind, updatedAt',
      reminders: 'id, dueAt, status, updatedAt',
      dayPlans: 'id, updatedAt',
      reviews: 'id, kind, updatedAt',
      settings: 'key, updatedAt',
    });
    // v2: recompensas y canjes. Solo añade tablas: nada de lo existente se toca ni se pierde.
    this.version(2).stores({
      rewards: 'id, updatedAt',
      redemptions: 'id, day, updatedAt',
    });
  }
}

export const db = new RumboDB();

/** Tablas que viajan a la nube y que entran en las copias de seguridad. */
export const SYNC_TABLES = ['goals', 'habits', 'habitLogs', 'pointEvents', 'reminders', 'dayPlans', 'reviews', 'settings', 'rewards', 'redemptions'] as const;
export type SyncTable = (typeof SYNC_TABLES)[number];

/** Clave primaria de cada tabla (settings usa `key`). */
export const keyOf = (table: SyncTable, rec: { id?: string; key?: string }): string =>
  (table === 'settings' ? rec.key : rec.id) as string;

// Aviso de "hubo cambios locales" para que la sincronización empuje a la nube.
type Listener = () => void;
const listeners = new Set<Listener>();
export const onLocalChange = (fn: Listener) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const notifyLocalChange = () => listeners.forEach((fn) => fn());
