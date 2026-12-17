import type { Goal, Reminder, PointEvent } from '../src/lib/types';

let n = 0;
export function goal(over: Partial<Goal> = {}): Goal {
  n++;
  return {
    id: `g${n}`, title: `Meta ${n}`, why: '', horizon: 'year', period: '2027', parentId: null,
    category: 'viajes', points: 10, manualProgress: 0, status: 'pending', subtasks: [], order: n,
    createdAt: n, updatedAt: n, ...over,
  };
}
export function reminder(over: Partial<Reminder> = {}): Reminder {
  n++;
  return {
    id: `r${n}`, title: `Recordatorio ${n}`, goalId: null, dueAt: 1_000, status: 'open', points: 5,
    createdAt: 0, updatedAt: 0, history: [], ...over,
  };
}
export function event(over: Partial<PointEvent> = {}): PointEvent {
  n++;
  return { id: `e${n}`, day: '2027-01-04', kind: 'habit', refId: 'h', label: 'x', points: 10, createdAt: 0, updatedAt: 0, ...over };
}
