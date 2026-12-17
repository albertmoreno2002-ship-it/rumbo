import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, RumboDB, SYNC_TABLES } from '../src/db/db';
import { migrateData, stripEnglishFocus } from '../src/db/migrate';
import { buildSeedGoals, buildSeedHabits, LEGACY_ORDEN_GROUP, ORDEN_GROUP } from '../src/db/seed';
import { goal } from './factories';

const V1 = {
  goals: 'id, parentId, horizon, period, updatedAt',
  habits: 'id, kind, updatedAt',
  habitLogs: 'id, habitId, period, updatedAt',
  pointEvents: 'id, day, kind, updatedAt',
  reminders: 'id, dueAt, status, updatedAt',
  dayPlans: 'id, updatedAt',
  reviews: 'id, kind, updatedAt',
  settings: 'key, updatedAt',
};

describe('migración del esquema de IndexedDB (v1 → v3)', () => {
  it('conserva todos los datos y añade las tablas de recompensas y de listas', async () => {
    const name = `rumbo-viejo-${Math.random()}`;
    const vieja = new Dexie(name);
    vieja.version(1).stores(V1);
    await vieja.table('goals').put(goal({ id: 'g-viejo', title: 'Viajar a París', why: 'Porque sí' }));
    await vieja.table('pointEvents').put({ id: 'e1', day: '2027-01-04', kind: 'habit', refId: 'h', label: 'Ejercicio', points: 10, createdAt: 1, updatedAt: 1 });
    await vieja.table('settings').put({ key: 'theme', value: 'dark', updatedAt: 5 });
    vieja.close();

    const nueva = new RumboDB(name);
    await nueva.open();
    expect(nueva.verno).toBe(3);
    expect((await nueva.goals.get('g-viejo'))?.title).toBe('Viajar a París');
    expect((await nueva.pointEvents.get('e1'))?.points).toBe(10);
    expect((await nueva.settings.get('theme'))?.value).toBe('dark');
    expect(await nueva.rewards.count()).toBe(0);
    expect(await nueva.redemptions.count()).toBe(0);
    expect(await nueva.checklists.count()).toBe(0);
    nueva.close();
    await Dexie.delete(name);
  });
  it('las tablas nuevas viajan a la nube y a las copias', () => {
    expect(SYNC_TABLES).toContain('rewards');
    expect(SYNC_TABLES).toContain('redemptions');
    expect(SYNC_TABLES).toContain('checklists');
  });
});

describe('migración de datos (migrateData)', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
  });

  it('quita solo la frase en inglés y respeta el resto', () => {
    expect(stripEnglishFocus('Para viajar sin traductor. Today’s focus: constancia.')).toBe('Para viajar sin traductor.');
    expect(stripEnglishFocus("Mi razón. Today's focus: constancia")).toBe('Mi razón.');
    expect(stripEnglishFocus('Sin inglés aquí.')).toBe('Sin inglés aquí.');
  });
  it('los datos de ejemplo nuevos ya no traen inglés', () => {
    expect(buildSeedGoals().some((g) => /today/i.test(g.why))).toBe(false);
  });
  it('arregla la meta de inglés ya guardada y no toca lo demás', async () => {
    const ing = goal({ id: 'seed:ingles', why: 'Para trabajar con marcas de fuera y viajar sin traductor. Today’s focus: constancia.', updatedAt: 0 });
    const otra = goal({ id: 'otra', why: 'Texto mío', updatedAt: 3 });
    await db.goals.bulkPut([ing, otra]);
    const r = await migrateData();
    expect(r.goals).toBe(1);
    expect((await db.goals.get('seed:ingles'))?.why).toBe('Para trabajar con marcas de fuera y viajar sin traductor.');
    expect(await db.goals.get('otra')).toEqual(otra);
  });
  it('renombra el grupo «Orden y espacios» a «Casa» sin perder hábitos', async () => {
    const hs = buildSeedHabits().map((h) => (h.group ? { ...h, group: LEGACY_ORDEN_GROUP } : h));
    await db.habits.bulkPut(hs);
    const r = await migrateData();
    expect(r.habits).toBe(6);
    const all = await db.habits.toArray();
    expect(all).toHaveLength(hs.length);
    expect(all.filter((h) => h.group === ORDEN_GROUP)).toHaveLength(6);
    expect(all.some((h) => h.group === LEGACY_ORDEN_GROUP)).toBe(false);
  });
  it('se puede repetir sin efecto', async () => {
    await db.habits.bulkPut(buildSeedHabits().map((h) => (h.group ? { ...h, group: LEGACY_ORDEN_GROUP } : h)));
    await migrateData();
    expect(await migrateData()).toEqual({ habits: 0, goals: 0 });
  });
});
