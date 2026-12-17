import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db/db';
import { createGoal, rescheduleGoal, setGoalDone } from '../src/db/repo';
import { boardText } from '../src/lib/boardText';
import { BOARD_MAX_BYTES, dataUrlBytes, fitSize, shrinkToFit, type Encoder } from '../src/lib/image';
import { defaultReviewYear, isAnnualReviewTime, nextYear, pickReviewYear, yearReview } from '../src/lib/yearReview';
import { exportBackup } from '../src/db/backup';
import { goal } from './factories';

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); });

describe('«Copiar metas 2027»', () => {
  const a = goal({ id: 'a', title: 'Viajar a París', why: 'Caminar esa ciudad', horizon: 'year', period: '2027', order: 1, measure: 'Vuelo reservado' });
  const m = goal({ id: 'm', title: 'Ahorrar 800 €', horizon: 'month', period: '2027-03', parentId: 'a', order: 2 });
  const w = goal({ id: 'w', title: 'Apartar 100 €', horizon: 'week', period: '2027-W12', parentId: 'm', order: 3 });
  const suelta = goal({ id: 's', title: 'Correr 5 km', horizon: 'month', period: '2027-05', order: 4 });
  const otroAnio = goal({ id: 'o', title: 'Del 2028', horizon: 'year', period: '2028', order: 5 });
  const borrada = goal({ id: 'b', title: 'Borrada', horizon: 'year', period: '2027', order: 6, deleted: true });

  it('incluye metas anuales, mensuales y semanales del año, con su madre, y deja fuera otros años y borradas', () => {
    const t = boardText([a, m, w, suelta, otroAnio, borrada], '2027');
    expect(t).toContain('Mis metas para 2027');
    expect(t).toContain('1. Viajar a París — por qué: Caminar esa ciudad — lo sabré cuando: Vuelo reservado');
    expect(t).toMatch(/Marzo 2027: Ahorrar 800 €/);
    expect(t).toContain('Apartar 100 €');
    expect(t.indexOf('Apartar 100 €')).toBeGreaterThan(t.indexOf('Ahorrar 800 €'));
    expect(t).toContain('Otras metas del año:');
    expect(t).toContain('Correr 5 km');
    expect(t).not.toContain('Del 2028');
    expect(t).not.toContain('Borrada');
    expect(t).toContain('tablero de visión');
  });
  it('sin metas dice que no hay', () => {
    expect(boardText([], '2027')).toBe('Aún no tengo metas para 2027.');
  });
});

describe('imagen del tablero: JPEG de unos 300 KB', () => {
  it('fitSize reduce sin ampliar y mantiene la proporción', () => {
    expect(fitSize(4000, 2000)).toEqual({ w: 1600, h: 800 });
    expect(fitSize(800, 600)).toEqual({ w: 800, h: 600 });
  });
  it('dataUrlBytes cuenta los bytes reales del base64', () => {
    expect(dataUrlBytes('data:image/jpeg;base64,QUJD')).toBe(3);
    expect(dataUrlBytes('data:image/jpeg;base64,QUI=')).toBe(2);
  });
  it('shrinkToFit baja calidad y luego tamaño hasta que cabe', async () => {
    const calls: Array<[number, number]> = [];
    // Simula una imagen que pesa 900 KB a calidad máxima y escala 1.
    const encode: Encoder = async (q, scale) => { calls.push([q, scale]); const bytes = Math.round(900_000 * q * scale * scale); return { bytes, dataUrl: `data:x;${bytes}` }; };
    const r = await shrinkToFit(encode);
    expect(r).not.toBeNull();
    expect(r!.bytes).toBeLessThanOrEqual(BOARD_MAX_BYTES);
    expect(r!.scale).toBeLessThan(1); // con calidad sola no bastaba
  });
  it('si una imagen ya cabe, no se toca la calidad más de lo necesario', async () => {
    const encode: Encoder = async () => ({ bytes: 100_000, dataUrl: 'data:x' });
    expect((await shrinkToFit(encode))!).toMatchObject({ quality: 0.86, scale: 1 });
  });
  it('si nada cabe, devuelve null (la interfaz muestra un mensaje en español)', async () => {
    expect(await shrinkToFit(async () => ({ bytes: 9_999_999, dataUrl: 'x' }))).toBeNull();
  });
  it('un data URL de 300 KB cabe en un documento de Firestore (límite 1 MB)', () => {
    const base64Chars = Math.ceil((BOARD_MAX_BYTES * 4) / 3);
    expect(base64Chars).toBeLessThan(1_000_000 * 0.6);
  });
  it('la imagen se guarda en IndexedDB (settings) y entra en la exportación', async () => {
    const { setSetting } = await import('../src/db/repo');
    await setSetting('boardImage:2027', { dataUrl: 'data:image/jpeg;base64,AAAA', bytes: 3, width: 10, height: 10, at: 1 });
    const backup = await exportBackup();
    expect(backup.tables.settings.some((r) => r.key === 'boardImage:2027')).toBe(true);
  });
});

describe('repaso anual', () => {
  it('se ofrece en diciembre y enero; en enero se repasa el año anterior', () => {
    expect(isAnnualReviewTime('2027-12-17')).toBe(true);
    expect(isAnnualReviewTime('2028-01-03')).toBe(true);
    expect(isAnnualReviewTime('2027-06-10')).toBe(false);
    expect(defaultReviewYear('2027-12-17')).toBe('2027');
    expect(defaultReviewYear('2028-01-03')).toBe('2027');
    expect(nextYear('2027')).toBe('2028');
  });
  it('si el año de la fecha no tiene metas, abre el año del tablero que sí las tiene', () => {
    const g2027 = goal({ id: 'x', horizon: 'year', period: '2027' });
    expect(pickReviewYear([g2027], '2026-12-17')).toBe('2027');
    expect(pickReviewYear([g2027], '2027-12-17')).toBe('2027');
    expect(pickReviewYear([], '2026-12-17')).toBe('2026');
  });
  it('separa cumplidas de no cumplidas y pasarlas al año siguiente las mueve (y marca reprogramada)', async () => {
    const sleep = () => new Promise((r) => setTimeout(r, 3)); // `order` es la hora de creación: que no empaten
    const hecha = await createGoal({ title: 'Hecha', horizon: 'year', period: '2027' }); await sleep();
    const pend1 = await createGoal({ title: 'Pendiente 1', horizon: 'year', period: '2027' }); await sleep();
    const pend2 = await createGoal({ title: 'Pendiente 2', horizon: 'year', period: '2027' });
    await setGoalDone(hecha.id, true);
    let r = yearReview(await db.goals.toArray(), '2027');
    expect(r.total).toBe(3);
    expect(r.done.map((g) => g.title)).toEqual(['Hecha']);
    expect(r.pending.map((p) => p.goal.title)).toEqual(['Pendiente 1', 'Pendiente 2']);

    await rescheduleGoal(pend1.id, '2028'); // «Pasar al año siguiente»
    const moved = (await db.goals.get(pend1.id))!;
    expect(moved.period).toBe('2028');
    expect(moved.rescheduledFrom).toBe('2027');
    expect((await db.goals.get(pend2.id))!.period).toBe('2027'); // la no elegida se queda
    r = yearReview(await db.goals.toArray(), '2027');
    expect(r.pending.map((p) => p.goal.title)).toEqual(['Pendiente 2']);
    expect(yearReview(await db.goals.toArray(), '2028').pending.map((p) => p.goal.title)).toEqual(['Pendiente 1']);
  });
});

describe('«¿Cómo sé que lo logré?»', () => {
  it('se guarda al crear la meta y es opcional', async () => {
    const con = await createGoal({ title: 'Con criterio', horizon: 'year', period: '2027', measure: '  5 clientes fijos  ' });
    const sin = await createGoal({ title: 'Sin criterio', horizon: 'year', period: '2027' });
    expect((await db.goals.get(con.id))!.measure).toBe('5 clientes fijos');
    expect((await db.goals.get(sin.id))!.measure).toBeUndefined();
  });
});
