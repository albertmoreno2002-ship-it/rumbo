import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db/db';
import { buildSeedHabits, migrateOrdenSplit, ORDEN_GROUP } from '../src/db/seed';
import { toggleDailyHabit } from '../src/db/repo';
import type { Habit } from '../src/lib/types';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

const OLD: Habit = { id: 'seed:orden', name: 'Orden (espacio y cosas)', kind: 'daily', points: 10, target: 1, icon: 'box', order: 1, createdAt: 0, updatedAt: 0 };

describe('Orden dividido por zonas', () => {
  it('la siembra nueva trae ropa, cosas, limpieza, baño, cocina y cuarto en un grupo', () => {
    const zonas = buildSeedHabits().filter((h) => h.group === ORDEN_GROUP);
    expect(zonas.map((h) => h.name)).toEqual(['Ropa', 'Organizar', 'Limpieza', 'Baño', 'Cocina', 'Cuarto']);
    expect(buildSeedHabits().some((h) => h.id === 'seed:orden')).toBe(false);
    expect(new Set(zonas.map((h) => h.icon)).size).toBe(6);
  });

  it('migra un dispositivo con el hábito único: lo archiva y añade las zonas, una sola vez', async () => {
    await db.habits.put(OLD);
    await toggleDailyHabit('seed:orden', '2027-01-04');
    await migrateOrdenSplit();
    expect((await db.habits.get('seed:orden'))?.archived).toBe(true);
    expect((await db.habits.toArray()).filter((h) => h.group === ORDEN_GROUP)).toHaveLength(6);
    await migrateOrdenSplit();
    expect(await db.habits.count()).toBe(7);
    // el historial de puntos del hábito antiguo se conserva
    expect(await db.pointEvents.count()).toBe(1);
  });

  it('no inventa zonas si el usuario ya no tenía ese hábito', async () => {
    await migrateOrdenSplit();
    expect(await db.habits.count()).toBe(0);
  });
});
