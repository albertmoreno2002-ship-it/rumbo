import { addDays, periodKeyFor, type DayKey } from './dates';
import { dayKeyOfTime } from './dates';
import { buildTree, derivedStatus } from './progress';
import type { DayPlan, Goal, Reminder } from './types';

export const PRIORITY_COUNT = 3;
export const DEFAULT_CLOSE_TIME = '22:00';

/** Meta principal del día: la del plan, si no la de ajustes, si no la primera meta anual viva. */
export function pickMainGoal(goals: Goal[], plan: DayPlan | undefined, settingId: string | null | undefined, day: DayKey): Goal | undefined {
  const live = goals.filter((g) => !g.deleted);
  const byId = new Map(live.map((g) => [g.id, g]));
  const year = day.slice(0, 4);
  const years = live.filter((g) => g.horizon === 'year').sort((a, b) => a.order - b.order);
  return (
    (plan?.mainGoalId && byId.get(plan.mainGoalId)) ||
    (settingId && byId.get(settingId)) ||
    years.find((g) => g.period === year) ||
    years.find((g) => g.period > year) ||
    years[0]
  );
}

/** Ideas para las 3 prioridades de `day`: recordatorios de ese día, metas del día/semana sin terminar y lo que quedó pendiente. */
export function suggestPriorities(input: { goals: Goal[]; reminders: Reminder[]; day: DayKey; previousPlan?: DayPlan }): string[] {
  const { goals, reminders, day, previousPlan } = input;
  const live = goals.filter((g) => !g.deleted);
  const tree = buildTree(live);
  const out: string[] = [];
  const push = (t: string) => {
    const s = t.trim();
    if (s && !out.some((x) => x.toLowerCase() === s.toLowerCase())) out.push(s);
  };
  reminders
    .filter((r) => !r.deleted && r.status === 'open' && dayKeyOfTime(r.dueAt) === day)
    .sort((a, b) => a.dueAt - b.dueAt)
    .forEach((r) => push(r.title));
  live.filter((g) => g.horizon === 'day' && g.period === day && derivedStatus(g, tree) !== 'done').forEach((g) => push(g.title));
  const wk = periodKeyFor('week', day);
  live.filter((g) => g.horizon === 'week' && g.period === wk && derivedStatus(g, tree) !== 'done').forEach((g) => push(g.title));
  // Las listas de pendientes no se sugieren: sus pendientes se pasan a mañana en el Cierre.
  previousPlan?.priorities.forEach((p, i) => { if (!previousPlan.prioDone[i] && previousPlan.prioKinds?.[i] !== 'list') push(p); });
  return out.slice(0, 8);
}

export const normalizePriorities = (list: string[]): string[] =>
  list.map((s) => s.trim()).filter(Boolean).slice(0, PRIORITY_COUNT);

export const tomorrowOf = (day: DayKey) => addDays(day, 1);

/** ¿Ya pasó la hora del cierre? (hhmm = "22:00") */
export function afterCloseTime(nowMs: number, closeTime: string): boolean {
  const d = new Date(nowMs);
  const [h, m] = closeTime.split(':').map(Number);
  return d.getHours() * 60 + d.getMinutes() >= h * 60 + m;
}

export function greeting(nowMs: number): string {
  const h = new Date(nowMs).getHours();
  return h >= 5 && h < 12 ? 'Buenos días' : h >= 12 && h < 20 ? 'Buenas tardes' : 'Buenas noches';
}
