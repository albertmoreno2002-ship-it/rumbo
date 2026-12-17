import { dayKeyOfTime, type DayKey } from './dates';
import type { Reminder } from './types';

/** Agrupa recordatorios por día (hora local), ordenados por hora. Ignora los borrados. */
export function remindersByDay(reminders: Reminder[]): Map<DayKey, Reminder[]> {
  const m = new Map<DayKey, Reminder[]>();
  for (const r of reminders) {
    if (r.deleted) continue;
    const k = dayKeyOfTime(r.dueAt);
    m.set(k, [...(m.get(k) ?? []), r]);
  }
  for (const list of m.values()) list.sort((a, b) => a.dueAt - b.dueAt);
  return m;
}

/** Recordatorios abiertos de los `days` días siguientes a `from` (sin incluir `from`). */
export function upcomingDays(reminders: Reminder[], from: DayKey, addDaysFn: (k: DayKey, n: number) => DayKey, days = 7): Array<{ day: DayKey; items: Reminder[] }> {
  const by = remindersByDay(reminders.filter((r) => r.status === 'open'));
  const out: Array<{ day: DayKey; items: Reminder[] }> = [];
  for (let i = 1; i <= days; i++) {
    const day = addDaysFn(from, i);
    const items = by.get(day);
    if (items?.length) out.push({ day, items });
  }
  return out;
}
