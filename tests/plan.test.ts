import { describe, expect, it } from 'vitest';
import { afterCloseTime, greeting, normalizePriorities, pickMainGoal, suggestPriorities } from '../src/lib/plan';
import { goal, reminder } from './factories';
import type { DayPlan } from '../src/lib/types';

const plan = (over: Partial<DayPlan> = {}): DayPlan => ({
  id: '2027-03-24', priorities: [], prioDone: [], intention: '', mainGoalId: null,
  wake: { water: false, light: false, clothes: false, step: false }, createdAt: 0, updatedAt: 0, ...over,
});

describe('plan del día', () => {
  it('meta principal: plan > ajuste > primera anual del año', () => {
    const a = goal({ id: 'a', order: 1 });
    const b = goal({ id: 'b', order: 2 });
    expect(pickMainGoal([a, b], undefined, undefined, '2027-03-24')?.id).toBe('a');
    expect(pickMainGoal([a, b], undefined, 'b', '2027-03-24')?.id).toBe('b');
    expect(pickMainGoal([a, b], plan({ mainGoalId: 'a' }), 'b', '2027-03-24')?.id).toBe('a');
  });
  it('ignora una meta principal borrada', () => {
    const a = goal({ id: 'a', order: 1 });
    const b = goal({ id: 'b', order: 2, deleted: true });
    expect(pickMainGoal([a, b], undefined, 'b', '2027-03-24')?.id).toBe('a');
  });
  it('normaliza a 3 prioridades sin vacías', () => {
    expect(normalizePriorities([' a ', '', 'b', 'c', 'd'])).toEqual(['a', 'b', 'c']);
  });
  it('sugerencias: recordatorios del día, metas de la semana y lo que quedó sin hacer', () => {
    const day = '2027-03-24';
    const due = new Date(2027, 2, 24, 10, 0).getTime();
    const sug = suggestPriorities({
      goals: [goal({ horizon: 'week', period: '2027-W12', title: 'Contactar a 10 negocios' }), goal({ horizon: 'week', period: '2027-W13', title: 'Otra semana' })],
      reminders: [reminder({ title: 'Enviar propuesta', dueAt: due }), reminder({ title: 'Cerrado', dueAt: due, status: 'done' })],
      day,
      previousPlan: plan({ priorities: ['Hacer pruebas', 'Enviar propuesta'], prioDone: [false, false] }),
    });
    expect(sug).toEqual(['Enviar propuesta', 'Contactar a 10 negocios', 'Hacer pruebas']);
  });
  it('hora de cierre y saludo', () => {
    expect(afterCloseTime(new Date(2027, 2, 24, 21, 59).getTime(), '22:00')).toBe(false);
    expect(afterCloseTime(new Date(2027, 2, 24, 22, 0).getTime(), '22:00')).toBe(true);
    expect(greeting(new Date(2027, 2, 24, 7).getTime())).toBe('Buenos días');
    expect(greeting(new Date(2027, 2, 24, 15).getTime())).toBe('Buenas tardes');
    expect(greeting(new Date(2027, 2, 24, 23).getTime())).toBe('Buenas noches');
  });
});

import { reviewStats } from '../src/lib/review';
import { event } from './factories';

describe('repaso', () => {
  it('resume puntos, hábitos y motivos del periodo (semana ISO)', () => {
    const due = new Date(2027, 0, 5, 10, 0).getTime(); // martes de la semana 2027-W01
    const stats = reviewStats('week', '2027-W01', {
      events: [
        event({ day: '2027-01-04', kind: 'habit', points: 10 }),
        event({ day: '2027-01-05', kind: 'weekly', points: 30 }),
        event({ day: '2027-01-11', kind: 'habit', points: 10 }), // otra semana
      ],
      logs: [],
      reminders: [
        reminder({ dueAt: due, status: 'done', closedAt: due }),
        reminder({ dueAt: due, status: 'notdone', reason: 'cansancio', closedAt: due }),
      ],
      goals: [goal({ horizon: 'week', period: '2027-W01', title: 'Algo', status: 'done' })],
    });
    expect(stats.points).toBe(40);
    expect(stats.habitDays).toBe(1);
    expect(stats.weeklyReached).toBe(1);
    expect(stats.remindersDone).toBe(1);
    expect(stats.remindersNotDone).toBe(1);
    expect(stats.topReason).toBe('Cansancio');
    expect(stats.goals[0].progress).toBe(100);
  });
  it('el periodo mensual cubre sus días', () => {
    const stats = reviewStats('month', '2027-02', { events: [event({ day: '2027-02-28', points: 7 }), event({ day: '2027-03-01', points: 9 })], logs: [], reminders: [], goals: [] });
    expect(stats.points).toBe(7);
  });
});
