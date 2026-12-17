import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db/db';
import { createReward, deleteReward, redeemReward, undoRedemption, updateReward } from '../src/db/repo';
import { balance, canRedeem, normalizeCost } from '../src/lib/rewards';
import { levelFor, totalPoints } from '../src/lib/points';
import { exportBackup, importBackup, parseBackup } from '../src/db/backup';
import { event } from './factories';

const DAY = '2027-01-05';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

const ganar = (n: number) => db.pointEvents.put(event({ id: `e:${n}:${Math.random()}`, points: n, day: DAY }));
const total = async () => totalPoints(await db.pointEvents.toArray());
const bal = async () => balance(await db.pointEvents.toArray(), await db.redemptions.toArray());

describe('recompensas: saldo', () => {
  it('disponible = total histórico − canjeado, y los canjes borrados no cuentan', () => {
    const ev = [event({ points: 100 }), event({ points: 50 })];
    const b = balance(ev, [
      { id: 'a', rewardId: 'r', label: 'x', cost: 40, day: DAY, createdAt: 0, updatedAt: 0 },
      { id: 'b', rewardId: 'r', label: 'y', cost: 500, day: DAY, createdAt: 0, updatedAt: 0, deleted: true },
    ]);
    expect(b).toEqual({ total: 150, spent: 40, available: 110 });
  });
  it('canRedeem exige saldo suficiente y un coste válido', () => {
    const b = { total: 100, spent: 0, available: 100 };
    expect(canRedeem(b, 100)).toBe(true);
    expect(canRedeem(b, 101)).toBe(false);
    expect(canRedeem(b, 0)).toBe(false);
    expect(canRedeem(b, NaN)).toBe(false);
  });
  it('el coste se normaliza a entero ≥ 1', () => {
    expect(normalizeCost('50')).toBe(50);
    expect(normalizeCost(49.6)).toBe(50);
    expect(normalizeCost(0)).toBe(0);
    expect(normalizeCost(-3)).toBe(0);
    expect(normalizeCost('abc')).toBe(0);
  });
});

describe('recompensas: crear y editar', () => {
  it('crea «Café especial» a 50 puntos', async () => {
    const r = await createReward({ name: '  Café especial ', cost: 50 });
    expect(r).toMatchObject({ name: 'Café especial', cost: 50 });
    expect(await db.rewards.count()).toBe(1);
  });
  it('rechaza nombre vacío o coste inválido', async () => {
    await expect(createReward({ name: ' ', cost: 10 })).rejects.toThrow(/nombre/);
    await expect(createReward({ name: 'x', cost: 0 })).rejects.toThrow(/coste/);
    await expect(createReward({ name: 'x', cost: Number.NaN })).rejects.toThrow(/coste/);
    expect(await db.rewards.count()).toBe(0);
  });
  it('edita nombre y coste', async () => {
    const r = await createReward({ name: 'Libro', cost: 300 });
    await updateReward(r.id, { cost: 250, name: 'Comprar un libro' });
    expect(await db.rewards.get(r.id)).toMatchObject({ name: 'Comprar un libro', cost: 250 });
    await expect(updateReward(r.id, { cost: -1 })).rejects.toThrow();
  });
});

describe('canje de recompensas', () => {
  it('canjear baja los puntos disponibles pero NO el total histórico ni el nivel', async () => {
    await ganar(120);
    const lvlAntes = levelFor(await total()).level;
    const r = await createReward({ name: 'Café especial', cost: 50 });
    const res = await redeemReward(r.id, DAY);
    expect(res.ok).toBe(true);
    const b = await bal();
    expect(b).toEqual({ total: 120, spent: 50, available: 70 });
    expect(await total()).toBe(120);
    expect(levelFor(await total()).level).toBe(lvlAntes);
    expect(await db.pointEvents.count()).toBe(1); // los eventos de puntos no se tocan
  });
  it('queda en el historial con el nombre y el coste del momento', async () => {
    await ganar(400);
    const r = await createReward({ name: 'Comprar un libro', cost: 300 });
    await redeemReward(r.id, DAY);
    await updateReward(r.id, { cost: 999, name: 'Otro nombre' });
    const [c] = await db.redemptions.toArray();
    expect(c).toMatchObject({ label: 'Comprar un libro', cost: 300, day: DAY, rewardId: r.id });
  });
  it('sin puntos suficientes no canjea y dice cuántos faltan', async () => {
    await ganar(30);
    const r = await createReward({ name: 'Café especial', cost: 50 });
    const res = await redeemReward(r.id, DAY);
    expect(res).toEqual({ ok: false, reason: 'insufficient', missing: 20 });
    expect(await db.redemptions.count()).toBe(0);
  });
  it('dos canjes simultáneos no gastan más de lo que hay', async () => {
    await ganar(60);
    const r = await createReward({ name: 'Café especial', cost: 50 });
    const [a, b] = await Promise.all([redeemReward(r.id, DAY), redeemReward(r.id, DAY)]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    expect((await bal()).available).toBe(10);
  });
  it('se puede canjear varias veces mientras alcance', async () => {
    await ganar(100);
    const r = await createReward({ name: 'Café', cost: 50 });
    expect((await redeemReward(r.id, DAY)).ok).toBe(true);
    expect((await redeemReward(r.id, DAY)).ok).toBe(true);
    expect((await redeemReward(r.id, DAY)).ok).toBe(false);
    expect((await bal()).available).toBe(0);
  });
  it('deshacer un canje devuelve los puntos', async () => {
    await ganar(100);
    const r = await createReward({ name: 'Café', cost: 50 });
    const res = await redeemReward(r.id, DAY);
    if (!res.ok) throw new Error('debía canjear');
    await undoRedemption(res.redemption.id);
    expect((await bal()).available).toBe(100);
  });
  it('una recompensa borrada no se canjea, pero sus canjes pasados se conservan', async () => {
    await ganar(100);
    const r = await createReward({ name: 'Café', cost: 50 });
    await redeemReward(r.id, DAY);
    await deleteReward(r.id);
    expect(await redeemReward(r.id, DAY)).toEqual({ ok: false, reason: 'missing' });
    expect((await bal()).spent).toBe(50);
  });
  it('si luego se desmarca un hábito y falta saldo, el disponible puede quedar en negativo pero el canje no se pierde', async () => {
    await ganar(50);
    const r = await createReward({ name: 'Café', cost: 50 });
    await redeemReward(r.id, DAY);
    await db.pointEvents.clear();
    expect((await bal()).available).toBe(-50);
    expect(await redeemReward(r.id, DAY)).toMatchObject({ ok: false, reason: 'insufficient' });
  });
});

describe('recompensas en la copia de seguridad', () => {
  it('se exportan y se recuperan', async () => {
    await ganar(100);
    const r = await createReward({ name: 'Café', cost: 50 });
    await redeemReward(r.id, DAY);
    const copia = parseBackup(JSON.stringify(await exportBackup()));
    await Promise.all(db.tables.map((t) => t.clear()));
    await importBackup(copia, 'replace');
    expect(await db.rewards.count()).toBe(1);
    expect((await bal()).available).toBe(50);
  });
  it('una copia vieja (sin recompensas) sigue siendo válida', () => {
    const vieja = JSON.stringify({ app: 'rumbo', version: 1, exportedAt: 1, tables: { goals: [], habits: [], habitLogs: [], pointEvents: [], reminders: [], dayPlans: [], reviews: [], settings: [] } });
    const b = parseBackup(vieja);
    expect(b.tables.rewards).toEqual([]);
    expect(b.tables.redemptions).toEqual([]);
  });
  it('rechaza un coste que no es número', () => {
    const mala = JSON.stringify({ app: 'rumbo', version: 1, exportedAt: 1, tables: { rewards: [{ id: 'a', name: 'x', cost: '50' }] } });
    expect(() => parseBackup(mala)).toThrow(/coste/);
  });
});

import { REWARD_EXAMPLES, exampleLabel } from '../src/lib/rewards';

describe('ejemplos de recompensas de la pantalla vacía', () => {
  it('son los tres pedidos, con su coste', () => {
    expect(REWARD_EXAMPLES.map(exampleLabel)).toEqual(['Un café especial · 50 puntos', 'Una tarde libre · 150 puntos', 'Un libro · 300 puntos']);
  });
  it('cada uno es una recompensa válida (nombre y coste positivo)', () => {
    for (const e of REWARD_EXAMPLES) {
      expect(e.name.trim()).not.toBe('');
      expect(normalizeCost(e.cost)).toBe(e.cost);
    }
  });
});
