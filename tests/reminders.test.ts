import { describe, expect, it } from 'vitest';
import { classify, completeReminder, createReminder, markNotDone, pendingCount, rescheduleCount, rescheduleReminder } from '../src/lib/reminders';
import { groupByWeekAndGoal, summarizeReasons, topReasons } from '../src/lib/reasons';
import { badgeSupported, updateBadge } from '../src/lib/badge';
import { goal, reminder } from './factories';

const NOW = new Date(2027, 2, 24, 12, 0).getTime(); // 24 mar 2027 12:00 local
const H = 3_600_000;

describe('estado de un recordatorio', () => {
  it('vencido, de hoy, futuro y cerrado', () => {
    expect(classify(reminder({ dueAt: NOW - H }), NOW)).toBe('overdue');
    expect(classify(reminder({ dueAt: NOW + H }), NOW)).toBe('today');
    expect(classify(reminder({ dueAt: NOW + 30 * H }), NOW)).toBe('upcoming');
    expect(classify(reminder({ status: 'done' }), NOW)).toBe('closed');
  });
  it('un recordatorio ignorado sigue vencido, nunca desaparece', () => {
    const r = reminder({ dueAt: NOW - 10 * 24 * H });
    expect(classify(r, NOW)).toBe('overdue');
    expect(classify(r, NOW + 30 * 24 * H)).toBe('overdue');
  });
  it('pendingCount suma vencidos + de hoy, no cuenta cerrados ni futuros', () => {
    const list = [
      reminder({ dueAt: NOW - H }),
      reminder({ dueAt: NOW + H }),
      reminder({ dueAt: NOW + 48 * H }),
      reminder({ status: 'done', dueAt: NOW - H }),
      reminder({ dueAt: NOW - H, deleted: true }),
    ];
    expect(pendingCount(list, NOW)).toBe(2);
  });
});

describe('cierre obligatorio', () => {
  it('crear exige título', () => {
    expect(createReminder({ id: 'x', title: '  ', dueAt: NOW, points: 5 }, NOW).ok).toBe(false);
    expect(createReminder({ id: 'x', title: 'Llamar', dueAt: NOW, points: 5 }, NOW).ok).toBe(true);
  });
  it('completar cierra y registra el historial', () => {
    const res = completeReminder(reminder({ dueAt: NOW - H }), NOW);
    expect(res.ok && res.value.status).toBe('done');
    expect(res.ok && res.value.closedAt).toBe(NOW);
  });
  it('reprogramar sin fecha o con fecha pasada se rechaza', () => {
    const r = reminder({ dueAt: NOW - H });
    expect(rescheduleReminder(r, null, NOW).ok).toBe(false);
    expect(rescheduleReminder(r, undefined, NOW).ok).toBe(false);
    expect(rescheduleReminder(r, Number.NaN, NOW).ok).toBe(false);
    expect(rescheduleReminder(r, NOW - 1, NOW).ok).toBe(false);
    expect(rescheduleReminder(r, NOW, NOW).ok).toBe(false);
  });
  it('reprogramar con fecha futura mantiene abierto y deja rastro', () => {
    const res = rescheduleReminder(reminder({ dueAt: NOW - H }), NOW + 5 * H, NOW);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.status).toBe('open');
      expect(res.value.dueAt).toBe(NOW + 5 * H);
      expect(rescheduleCount(res.value)).toBe(1);
    }
  });
  it('"no hecho" exige un motivo válido; la nota es opcional', () => {
    const r = reminder({ dueAt: NOW - H });
    expect(markNotDone(r, null, 'x', NOW).ok).toBe(false);
    expect(markNotDone(r, 'inventado' as never, '', NOW).ok).toBe(false);
    const res = markNotDone(r, 'cansancio', '  ', NOW);
    expect(res.ok && res.value.status).toBe('notdone');
    expect(res.ok && res.value.reasonNote).toBeUndefined();
    const withNote = markNotDone(r, 'olvido', ' me distraje ', NOW);
    expect(withNote.ok && withNote.value.reasonNote).toBe('me distraje');
  });
  it('no se puede cerrar dos veces', () => {
    const done = reminder({ status: 'done' });
    expect(completeReminder(done, NOW).ok).toBe(false);
    expect(rescheduleReminder(done, NOW + H, NOW).ok).toBe(false);
    expect(markNotDone(done, 'olvido', '', NOW).ok).toBe(false);
  });
});

describe('recuento de motivos', () => {
  const g1 = goal({ id: 'g1', title: 'Mejorar mi inglés' });
  const mk = (reason: 'sin_tiempo' | 'cansancio' | 'olvido', dueAt: number, goalId: string | null) =>
    reminder({ status: 'notdone', reason, dueAt, goalId });
  const list = [
    mk('sin_tiempo', NOW, 'g1'),
    mk('sin_tiempo', NOW - 24 * H, 'g1'),
    mk('cansancio', NOW - 24 * H, null),
    mk('olvido', NOW - 14 * 24 * H, 'g1'),
    reminder({ status: 'done' }),
    reminder({ status: 'open' }),
  ];
  it('ordena motivos por frecuencia y calcula porcentajes', () => {
    const t = topReasons(list);
    expect(t[0]).toMatchObject({ reason: 'sin_tiempo', count: 2 });
    expect(t[0].pct).toBeCloseTo(0.5);
    expect(t).toHaveLength(3);
  });
  it('agrupa por semana (reciente primero) y por meta', () => {
    const groups = groupByWeekAndGoal(list, [g1]);
    expect(groups).toHaveLength(2);
    expect(groups[0].week > groups[1].week).toBe(true);
    expect(groups[0].total).toBe(3);
    expect(groups[0].goals[0].goalTitle).toBe('Mejorar mi inglés');
    expect(groups[0].goals.some((g) => g.goalTitle === 'Sin meta asociada')).toBe(true);
  });
  it('resumen automático menciona el motivo principal', () => {
    expect(summarizeReasons(list)).toContain('«sin tiempo»');
    expect(summarizeReasons([])).toContain('Todavía no hay');
  });
  it('detecta empates', () => {
    const tie = [mk('sin_tiempo', NOW, null), mk('cansancio', NOW, null)];
    expect(summarizeReasons(tie)).toContain('empate');
  });
});

describe('insignia (Badging API)', () => {
  it('sin soporte devuelve false y no lanza', async () => {
    const nav = {} as Navigator;
    expect(badgeSupported(nav)).toBe(false);
    await expect(updateBadge(3, nav)).resolves.toBe(false);
  });
  it('llama a setAppBadge con el número, y a clearAppBadge con 0', async () => {
    const calls: string[] = [];
    const nav = {
      setAppBadge: async (n?: number) => void calls.push(`set:${n}`),
      clearAppBadge: async () => void calls.push('clear'),
    } as unknown as Navigator;
    expect(await updateBadge(4, nav)).toBe(true);
    expect(await updateBadge(0, nav)).toBe(true);
    expect(calls).toEqual(['set:4', 'clear']);
  });
  it('si el navegador lanza error, no rompe la app', async () => {
    const nav = { setAppBadge: async () => { throw new Error('denied'); } } as unknown as Navigator;
    await expect(updateBadge(2, nav)).resolves.toBe(false);
  });
});

import { quickSlots, relativeDue, fromLocalInput, toLocalInput } from '../src/lib/format';

describe('formato de recordatorios', () => {
  it('relativeDue para vencidos y futuros', () => {
    expect(relativeDue(NOW - 5 * 60_000, NOW)).toBe('venció hace 5 min');
    expect(relativeDue(NOW - 3 * H, NOW)).toBe('venció hace 3 h');
    expect(relativeDue(NOW - 50 * H, NOW)).toBe('venció hace 2 días');
    expect(relativeDue(NOW + 2 * H, NOW)).toBe('hoy 14:00');
    expect(relativeDue(NOW + 21 * H, NOW)).toBe('mañana 09:00');
  });
  it('datetime-local ida y vuelta', () => {
    expect(fromLocalInput(toLocalInput(NOW))).toBe(NOW);
    expect(fromLocalInput('')).toBeNull();
  });
  it('quickSlots siempre devuelve horas futuras', () => {
    for (const s of quickSlots(NOW)) expect(s.at).toBeGreaterThan(NOW);
  });
});
