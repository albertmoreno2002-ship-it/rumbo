import { describe, expect, it } from 'vitest';
import { HOURS, THIN_SPACE, minuteOptions, pct, splitTime } from '../src/lib/format';
import { DELETE_WARNING, deleteGoalConfirm, runIfConfirmed } from '../src/lib/confirm';
import { hasPeriod, periodLabel } from '../src/lib/dates';
import { reviewPeriodLabel } from '../src/lib/periods';
import { summarizeReasons } from '../src/lib/reasons';
import { reminder } from './factories';

describe('formato de porcentaje único', () => {
  it('«0 %» con espacio fino que no se parte de línea', () => {
    expect(THIN_SPACE).toBe(' ');
    expect(pct(0)).toBe('0 %');
    expect(pct(44.6)).toBe('45 %');
    expect(pct(100)).toBe('100 %');
    expect(pct(NaN)).toBe('0 %');
  });
  it('nunca sale pegado («45%») ni con espacio normal', () => {
    for (const n of [0, 7, 50, 99.5, 100]) expect(pct(n)).toMatch(/^\d+ %$/);
  });
  it('los resúmenes automáticos usan el mismo formato', () => {
    const r = [reminder({ status: 'notdone', reason: 'olvido', dueAt: 1 })];
    const texto = summarizeReasons(r);
    expect(texto).toContain('100\u202f%');
    expect(texto).not.toMatch(/\d%/);
    expect(texto).not.toMatch(/\d %/); // con espacio normal
  });
});

describe('hora de 24 horas', () => {
  it('ofrece las 24 horas de 00 a 23', () => {
    expect(HOURS).toHaveLength(24);
    expect(HOURS[0]).toBe('00');
    expect(HOURS[22]).toBe('22');
    expect(HOURS[23]).toBe('23');
  });
  it('«22:00» se separa en hora y minutos y se vuelve a unir igual', () => {
    expect(splitTime('22:00')).toEqual({ h: '22', m: '00' });
    expect(`${splitTime('07:05').h}:${splitTime('07:05').m}`).toBe('07:05');
  });
  it('un valor inválido cae en 22:00, nunca en «a. m./p. m.»', () => {
    expect(splitTime('')).toEqual({ h: '22', m: '00' });
    expect(splitTime('10:00 PM')).toEqual({ h: '22', m: '00' });
    expect(splitTime('24:10')).toEqual({ h: '22', m: '00' });
  });
  it('los minutos van de 5 en 5 y se conserva uno suelto (p. ej. «en 1 hora»)', () => {
    expect(minuteOptions()).toHaveLength(12);
    expect(minuteOptions('32')).toContain('32');
    expect(minuteOptions('30')).toHaveLength(12);
  });
});

describe('confirmación al eliminar una meta', () => {
  it('el mensaje dice «Esto no se puede deshacer» y hay dos botones: Cancelar y Eliminar', () => {
    const c = deleteGoalConfirm('Viajar a París', 0);
    expect(c.message).toContain(DELETE_WARNING);
    expect(c.message).toContain('Esto no se puede deshacer');
    expect(c.message).toContain('«Viajar a París»');
    expect([c.cancel, c.confirm]).toEqual(['Cancelar', 'Eliminar']);
  });
  it('avisa de las metas que cuelgan de ella', () => {
    expect(deleteGoalConfirm('A', 1).message).toContain('la meta que cuelga de ella');
    expect(deleteGoalConfirm('A', 4).message).toContain('las 4 metas que cuelgan de ella');
  });
  it('regla: sin confirmación no se borra nada', async () => {
    let borrado = 0;
    expect(await runIfConfirmed(false, () => { borrado++; })).toBe(false);
    expect(borrado).toBe(0);
    expect(await runIfConfirmed(true, () => { borrado++; })).toBe(true);
    expect(borrado).toBe(1);
  });
});

describe('metas sin fecha y encabezado del repaso', () => {
  it('detecta periodos vacíos o inválidos', () => {
    expect(hasPeriod('month', '')).toBe(false);
    expect(hasPeriod('week', '2027-13')).toBe(false);
    expect(hasPeriod('month', '2027-03')).toBe(true);
    expect(hasPeriod('year', '2027')).toBe(true);
    expect(periodLabel('month', '')).toBe('Sin fecha');
  });
  it('el repaso solo muestra el periodo, sin día de la semana ni inglés', () => {
    expect(reviewPeriodLabel('week', '2026-W51')).toBe('Semana 51 · 14–20 dic');
    expect(reviewPeriodLabel('month', '2026-12')).toBe('Diciembre 2026');
    expect(reviewPeriodLabel('week', '2026-W51')).not.toMatch(/domingo|guided|review/i);
  });
});
