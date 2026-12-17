import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db/db';
import { exportBackup, importBackup, parseBackup } from '../src/db/backup';
import { bumpWeeklyHabit, createGoal, deleteGoal, setGoalDone, toggleDailyHabit, completeReminderById, addReminder } from '../src/db/repo';
import { buildSeedGoals, buildSeedHabits } from '../src/db/seed';
import { totalPoints } from '../src/lib/points';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await db.goals.bulkPut(buildSeedGoals());
  await db.habits.bulkPut(buildSeedHabits());
});

describe('copia de seguridad', () => {
  it('exporta e importa (replace) sin perder datos', async () => {
    await toggleDailyHabit('seed:ejercicio', '2027-01-04');
    await db.settings.put({ key: 'local:seeded', value: true, updatedAt: 1 });
    const backup = await exportBackup();
    expect(backup.tables.settings.some((s) => String(s.key).startsWith('local:'))).toBe(false);
    const text = JSON.stringify(backup);
    await Promise.all(db.tables.map((t) => t.clear()));
    const res = await importBackup(parseBackup(text), 'replace');
    expect(res.imported).toBeGreaterThan(30);
    expect(await db.goals.count()).toBe(buildSeedGoals().length);
    expect((await db.habitLogs.toArray())).toHaveLength(1);
  });
  it('merge conserva lo más reciente', async () => {
    const backup = await exportBackup();
    await db.goals.update('seed:paris', { title: 'Editada', updatedAt: 5000 });
    await importBackup(parseBackup(JSON.stringify(backup)), 'merge');
    expect((await db.goals.get('seed:paris'))!.title).toBe('Editada');
  });
  it('rechaza archivos que no son de Rumbo', () => {
    expect(() => parseBackup('no json')).toThrow(/JSON/);
    expect(() => parseBackup('{"app":"otra"}')).toThrow(/Rumbo/);
    expect(() => parseBackup('{"app":"rumbo","version":9,"tables":{}}')).toThrow(/Versión/);
    expect(() => parseBackup('{"app":"rumbo","version":1,"tables":{"goals":[{"sinid":1}]}}')).toThrow(/dañado/);
  });
});

describe('puntos en la base de datos', () => {
  it('marcar un hábito dos veces no duplica; desmarcar quita los puntos', async () => {
    await toggleDailyHabit('seed:ejercicio', '2027-01-04');
    expect(totalPoints(await db.pointEvents.toArray())).toBe(10);
    await toggleDailyHabit('seed:ejercicio', '2027-01-04');
    expect(totalPoints((await db.pointEvents.toArray()).filter((e) => !e.deleted))).toBe(0);
    await toggleDailyHabit('seed:ejercicio', '2027-01-04');
    expect(totalPoints((await db.pointEvents.toArray()).filter((e) => !e.deleted))).toBe(10);
  });
  it('meta semanal: los puntos llegan solo al alcanzar el objetivo, una vez', async () => {
    const day = '2027-01-05';
    expect((await bumpWeeklyHabit('seed:videos', 1, day)).points).toBe(0);
    expect((await bumpWeeklyHabit('seed:videos', 1, day)).points).toBe(0);
    expect((await bumpWeeklyHabit('seed:videos', 1, day)).points).toBe(30);
    expect((await bumpWeeklyHabit('seed:videos', 1, day)).points).toBe(0); // cuarta vez: no repite
    expect(totalPoints((await db.pointEvents.toArray()).filter((e) => !e.deleted))).toBe(30);
  });
  it('completar metas hijas completa y puntúa al padre; borrar la meta retira puntos', async () => {
    await setGoalDone('seed:paris-w12', true);
    await setGoalDone('seed:paris-m3', false); // el padre se deriva, no se marca
    const ev = (await db.pointEvents.toArray()).filter((e) => !e.deleted).map((e) => e.id).sort();
    expect(ev).toContain('goal:seed:paris-w12');
    expect(ev).toContain('goal:seed:paris-m3'); // su única hija está hecha → 100 %
    await deleteGoal('seed:paris-w12');
    expect((await db.pointEvents.toArray()).filter((e) => !e.deleted && e.id === 'goal:seed:paris-w12')).toHaveLength(0);
  });
  it('un recordatorio completado da sus puntos una vez', async () => {
    const r = await addReminder({ title: 'x', dueAt: Date.now() + 1000 });
    if (!r.ok) throw new Error('no creó');
    await completeReminderById(r.value.id);
    const again = await completeReminderById(r.value.id);
    expect(again.ok).toBe(false);
    expect(totalPoints((await db.pointEvents.toArray()).filter((e) => !e.deleted))).toBe(5);
  });
  it('crear metas a mano y la jerarquía persisten', async () => {
    const g = await createGoal({ title: 'Nueva', horizon: 'month', period: '2027-03', parentId: 'seed:paris' });
    expect((await db.goals.get(g.id))!.parentId).toBe('seed:paris');
  });
});
