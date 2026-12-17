import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db/db';
import { exportBackup, importBackup, parseBackup } from '../src/db/backup';
import {
  addListSlot, addPrioritySlot, passPendingToTomorrow, removePrioritySlot, saveDayPlan, togglePrioritySlot, updateChecklist,
} from '../src/db/repo';
import { addItem, editItem, getSlots, listProgress, mergePending, moveItem, removeItem, slotsPatch, toggleItem } from '../src/lib/slots';
import { suggestPriorities } from '../src/lib/plan';
import { totalPoints } from '../src/lib/points';
import type { ChecklistItem } from '../src/lib/types';

const HOY = '2027-01-05';
const MANANA = '2027-01-06';
let n = 0;
const id = () => `i${++n}`;
const it3 = (): ChecklistItem[] => ['Comprar leche', 'Comprar papas', 'Comprar huevos'].reduce<ChecklistItem[]>((a, t) => addItem(a, t, id()), []);

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('lógica pura de la lista', () => {
  it('añade, marca, edita, elimina y reordena', () => {
    let items = it3();
    expect(items.map((i) => i.text)).toEqual(['Comprar leche', 'Comprar papas', 'Comprar huevos']);
    items = toggleItem(items, items[1].id);
    expect(listProgress(items).label).toBe('1 de 3 listos');
    items = editItem(items, items[0].id, '  Comprar   leche entera ');
    expect(items[0].text).toBe('Comprar leche entera');
    items = moveItem(items, items[2].id, -1);
    expect(items.map((i) => i.text)).toEqual(['Comprar leche entera', 'Comprar huevos', 'Comprar papas']);
    items = moveItem(items, items[0].id, -1); // ya es el primero: no cambia
    expect(items[0].text).toBe('Comprar leche entera');
    items = removeItem(items, items[1].id);
    expect(items).toHaveLength(2);
  });
  it('un texto vacío no añade ni edita; el contador marca «completa» solo con todos hechos', () => {
    const items = it3();
    expect(addItem(items, '   ', 'x')).toHaveLength(3);
    expect(editItem(items, items[0].id, '  ')[0].text).toBe('Comprar leche');
    expect(listProgress([]).complete).toBe(false);
    expect(listProgress(items.map((i) => ({ ...i, done: true }))).complete).toBe(true);
  });
  it('mergePending no repite los que ya están sin marcar', () => {
    const target = addItem([], 'Comprar leche', 'a');
    const out = mergePending(target, it3(), id);
    expect(out.map((i) => i.text)).toEqual(['Comprar leche', 'Comprar papas', 'Comprar huevos']);
  });
});

describe('prioridades de los planes antiguos', () => {
  it('un plan con solo textos se lee como notas y no se pierde', async () => {
    await db.dayPlans.put({ id: HOY, priorities: ['Escribir mi oferta', 'Salir a correr'], prioDone: [true, false], intention: '', mainGoalId: null, wake: { water: false, light: false, clothes: false, step: false }, createdAt: 1, updatedAt: 1 });
    const slots = getSlots(await db.dayPlans.get(HOY));
    expect(slots.map((s) => [s.kind, s.text, s.done])).toEqual([['note', 'Escribir mi oferta', true], ['note', 'Salir a correr', false]]);
    // Añadir una lista conserva las dos anteriores y su marca.
    await addListSlot(HOY, 'Compras');
    const after = getSlots(await db.dayPlans.get(HOY));
    expect(after.map((s) => s.kind)).toEqual(['note', 'note', 'list']);
    expect(after[0].done).toBe(true);
  });
  it('slotsPatch y getSlots son inversos y limitan a 3', () => {
    const slots = [1, 2, 3, 4].map((k) => ({ kind: 'note' as const, text: `n${k}`, ref: null, done: false }));
    expect(getSlots(slotsPatch(slots))).toHaveLength(3);
  });
  it('las ideas de prioridades no sugieren una lista', () => {
    const previousPlan = { id: HOY, priorities: ['Compras', 'Llamar'], prioDone: [false, false], prioKinds: ['list', 'note'] as const, prioRefs: ['x', null], intention: '', mainGoalId: null, wake: { water: false, light: false, clothes: false, step: false }, createdAt: 1, updatedAt: 1 };
    const out = suggestPriorities({ goals: [], reminders: [], day: MANANA, previousPlan: { ...previousPlan, prioKinds: [...previousPlan.prioKinds] } });
    expect(out).toEqual(['Llamar']);
  });
});

describe('prioridad de tipo Lista guardada en la base', () => {
  it('crea una lista con tres pendientes, marca uno y se conserva al releer la base', async () => {
    const lid = await addListSlot(HOY, 'Compras');
    expect(lid).toBeTruthy();
    for (const t of ['Comprar leche', 'Comprar papas', 'Comprar huevos']) await updateChecklist(lid!, (items) => addItem(items, t, id()));
    const first = (await db.checklists.get(lid!))!.items[0];
    await updateChecklist(lid!, (items) => toggleItem(items, first.id));
    const saved = (await db.checklists.get(lid!))!;
    expect(saved.items.map((i) => [i.text, i.done])).toEqual([['Comprar leche', true], ['Comprar papas', false], ['Comprar huevos', false]]);
    expect(listProgress(saved.items).label).toBe('1 de 3 listos');
    // Eliminar un pendiente.
    await updateChecklist(lid!, (items) => removeItem(items, saved.items[1].id));
    expect((await db.checklists.get(lid!))!.items.map((i) => i.text)).toEqual(['Comprar leche', 'Comprar huevos']);
  });
  it('máximo 3 prioridades y quitar una lista la borra (borrado lógico)', async () => {
    await addPrioritySlot(HOY, { kind: 'note', text: 'A' });
    await addPrioritySlot(HOY, { kind: 'note', text: 'B' });
    const lid = await addListSlot(HOY, 'C');
    expect(lid).toBeTruthy();
    expect(await addListSlot(HOY, 'D')).toBeNull();
    expect(await addPrioritySlot(HOY, { kind: 'note', text: 'E' })).toBe(false);
    await removePrioritySlot(HOY, 2);
    expect((await db.checklists.get(lid!))!.deleted).toBe(true);
    expect(getSlots(await db.dayPlans.get(HOY))).toHaveLength(2);
  });
  it('una meta enlazada se guarda con su id y se puede marcar', async () => {
    await addPrioritySlot(HOY, { kind: 'goal', text: 'Viajar a París', ref: 'seed:paris' });
    expect(getSlots(await db.dayPlans.get(HOY))[0]).toMatchObject({ kind: 'goal', ref: 'seed:paris', done: false });
    expect(await togglePrioritySlot(HOY, 0)).toBe(true);
  });
  it('las listas NO dan ni quitan puntos', async () => {
    const lid = await addListSlot(HOY, 'Compras');
    await updateChecklist(lid!, (items) => addItem(items, 'Leche', id()));
    await updateChecklist(lid!, (items) => toggleItem(items, items[0].id));
    await updateChecklist(lid!, (items) => removeItem(items, items[0].id));
    await passPendingToTomorrow(HOY, MANANA);
    expect(await db.pointEvents.count()).toBe(0);
    expect(totalPoints(await db.pointEvents.toArray())).toBe(0);
  });
});

describe('Cierre: ¿los paso a mañana?', () => {
  async function hoyConLista() {
    const lid = (await addListSlot(HOY, 'Compras'))!;
    for (const t of ['Comprar leche', 'Comprar papas', 'Comprar huevos']) await updateChecklist(lid, (items) => addItem(items, t, id()));
    await updateChecklist(lid, (items) => toggleItem(items, items[0].id));
    return lid;
  }
  it('Sí: copia solo los pendientes sin marcar a una lista de mañana con el mismo nombre; hoy no cambia', async () => {
    const lid = await hoyConLista();
    expect(await passPendingToTomorrow(HOY, MANANA)).toBe(2);
    const slots = getSlots(await db.dayPlans.get(MANANA));
    expect(slots).toHaveLength(1);
    expect(slots[0]).toMatchObject({ kind: 'list', text: 'Compras' });
    const manana = (await db.checklists.get(slots[0].ref!))!;
    expect(manana.day).toBe(MANANA);
    expect(manana.items.map((i) => [i.text, i.done])).toEqual([['Comprar papas', false], ['Comprar huevos', false]]);
    expect((await db.checklists.get(lid))!.items).toHaveLength(3); // hoy se queda igual
  });
  it('Sí dos veces no duplica; y se une a la lista de mañana si ya existe una con ese nombre', async () => {
    await hoyConLista();
    const mid = (await addListSlot(MANANA, 'compras'))!;
    await updateChecklist(mid, (items) => addItem(items, 'Pan', id()));
    await passPendingToTomorrow(HOY, MANANA);
    await passPendingToTomorrow(HOY, MANANA);
    expect(getSlots(await db.dayPlans.get(MANANA))).toHaveLength(1);
    expect((await db.checklists.get(mid))!.items.map((i) => i.text)).toEqual(['Pan', 'Comprar papas', 'Comprar huevos']);
  });
  it('No (no llamar a la función): mañana no recibe nada, los pendientes no pasan solos', async () => {
    await hoyConLista();
    expect(await db.dayPlans.get(MANANA)).toBeUndefined();
    expect(await db.checklists.where('day').equals(MANANA).count()).toBe(0);
  });
  it('si no hay pendientes sin marcar no copia nada', async () => {
    const lid = (await addListSlot(HOY, 'Compras'))!;
    await updateChecklist(lid, (items) => addItem(items, 'Leche', id()));
    await updateChecklist(lid, (items) => toggleItem(items, items[0].id));
    expect(await passPendingToTomorrow(HOY, MANANA)).toBe(0);
    expect(await db.dayPlans.get(MANANA)).toBeUndefined();
  });
  it('mañana con 3 prioridades sin lista: no hay dónde ponerlos y no rompe nada', async () => {
    await hoyConLista();
    for (const t of ['a', 'b', 'c']) await addPrioritySlot(MANANA, { kind: 'note', text: t });
    expect(await passPendingToTomorrow(HOY, MANANA)).toBe(0);
    expect(getSlots(await db.dayPlans.get(MANANA))).toHaveLength(3);
  });
});

describe('copia de seguridad y sincronización', () => {
  it('la exportación incluye las listas y se recuperan al importar', async () => {
    const lid = (await addListSlot(HOY, 'Compras'))!;
    await updateChecklist(lid, (items) => addItem(addItem(items, 'Leche', id()), 'Papas', id()));
    const backup = await exportBackup();
    expect(backup.tables.checklists).toHaveLength(1);
    expect(backup.tables.checklists[0]).toMatchObject({ title: 'Compras', day: HOY });
    const text = JSON.stringify(backup);
    await Promise.all(db.tables.map((t) => t.clear()));
    await importBackup(parseBackup(text), 'replace');
    expect((await db.checklists.get(lid))!.items.map((i) => i.text)).toEqual(['Leche', 'Papas']);
    expect(getSlots(await db.dayPlans.get(HOY))[0]).toMatchObject({ kind: 'list', ref: lid });
  });
  it('una copia antigua (sin listas) se sigue pudiendo importar', () => {
    const vieja = JSON.stringify({ app: 'rumbo', version: 1, exportedAt: 1, tables: { goals: [], dayPlans: [] } });
    expect(parseBackup(vieja).tables.checklists).toEqual([]);
  });
  it('la tabla checklists viaja a la nube (está en SYNC_TABLES) y se actualiza con updatedAt', async () => {
    const { SYNC_TABLES } = await import('../src/db/db');
    expect(SYNC_TABLES).toContain('checklists');
    const lid = (await addListSlot(HOY, 'Compras'))!;
    const t0 = (await db.checklists.get(lid))!.updatedAt;
    await new Promise((r) => setTimeout(r, 3));
    await updateChecklist(lid, (items) => addItem(items, 'Leche', id()));
    expect((await db.checklists.get(lid))!.updatedAt).toBeGreaterThan(t0);
  });
  it('guardar el plan con saveDayPlan (intención) no pierde los tipos de prioridad', async () => {
    await addListSlot(HOY, 'Compras');
    await saveDayPlan(HOY, { intention: 'Empiezo' });
    expect(getSlots(await db.dayPlans.get(HOY))[0].kind).toBe('list');
  });
});
