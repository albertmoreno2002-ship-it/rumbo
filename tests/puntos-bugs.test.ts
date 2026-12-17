import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db/db';
import { bumpWeeklyHabit, createGoal, setGoalDone, toggleDailyHabit, updateHabit, completeReminderById, addReminder, setGoalDone as done } from '../src/db/repo';
import { buildSeedHabits } from '../src/db/seed';
import { levelFor, pointsByDay, totalPoints } from '../src/lib/points';
import { parseBackup } from '../src/db/backup';
import { event } from './factories';

const DAY = '2027-01-05';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await db.habits.bulkPut(buildSeedHabits());
});

const pts = async () => totalPoints(await db.pointEvents.toArray());

describe('puntos congelados: marcar rápido (carreras)', () => {
  it('dos toques seguidos en un hábito diario lo dejan desmarcado y sin puntos', async () => {
    await Promise.all([toggleDailyHabit('seed:ejercicio', DAY), toggleDailyHabit('seed:ejercicio', DAY)]);
    expect((await db.habitLogs.get(`seed:ejercicio:${DAY}`))?.done).toBe(false);
    expect(await pts()).toBe(0);
  });

  it('tres toques seguidos lo dejan marcado, con los puntos una sola vez', async () => {
    await Promise.all([1, 2, 3].map(() => toggleDailyHabit('seed:ejercicio', DAY)));
    expect((await db.habitLogs.get(`seed:ejercicio:${DAY}`))?.done).toBe(true);
    expect(await pts()).toBe(10);
  });

  it('la meta semanal cuenta todos los toques rápidos y da los puntos al llegar al objetivo', async () => {
    // «Crear videos»: objetivo 3 por semana, 30 puntos
    await Promise.all([1, 2, 3].map(() => bumpWeeklyHabit('seed:videos', 1, DAY)));
    const log = await db.habitLogs.toArray();
    expect(log[0].count).toBe(3);
    expect(log[0].done).toBe(true);
    expect(await pts()).toBe(30);
  });

  it('subir y bajar rápido deja la cuenta y los puntos coherentes', async () => {
    await Promise.all([1, 1, 1, -1].map((d) => bumpWeeklyHabit('seed:videos', d as 1 | -1, DAY)));
    const log = (await db.habitLogs.toArray())[0];
    expect(log.count).toBe(2);
    expect(log.done).toBe(false);
    expect(await pts()).toBe(0);
  });

  it('hecho y reabierto en seguida no deja puntos de una meta que ya no está hecha', async () => {
    const g = await createGoal({ title: 'Meta', horizon: 'day', period: DAY, points: 7 });
    await Promise.all([setGoalDone(g.id, true), setGoalDone(g.id, false)]);
    const status = (await db.goals.get(g.id))!.status;
    expect(status).toBe('pending');
    expect(await pts()).toBe(0);
  });
});

describe('puntos congelados: cambiar el objetivo semanal', () => {
  it('bajar el objetivo por debajo de lo ya hecho da los puntos al momento', async () => {
    await bumpWeeklyHabit('seed:videos', 1, DAY);
    await bumpWeeklyHabit('seed:videos', 1, DAY); // 2 de 3
    await updateHabit('seed:videos', { target: 2 }, DAY);
    expect(await pts()).toBe(30);
    expect((await db.habitLogs.toArray())[0].done).toBe(true);
  });

  it('subir el objetivo retira los puntos hasta volver a cumplirlo', async () => {
    for (let i = 0; i < 3; i++) await bumpWeeklyHabit('seed:videos', 1, DAY);
    expect(await pts()).toBe(30);
    await updateHabit('seed:videos', { target: 5 }, DAY);
    expect(await pts()).toBe(0);
    await bumpWeeklyHabit('seed:videos', 1, DAY);
    await bumpWeeklyHabit('seed:videos', 1, DAY);
    expect(await pts()).toBe(30);
  });
});

describe('puntos corruptos no deben congelar el marcador', () => {
  it('ignora puntos que no son números (NaN, texto) en el total y por día', () => {
    const evs = [event({ points: 10 }), event({ points: '5' as unknown as number }), event({ points: NaN }), event({ points: Infinity })];
    expect(totalPoints(evs)).toBe(10);
    expect(pointsByDay(evs).get('2027-01-04')).toBe(10);
    expect(levelFor(totalPoints(evs)).level).toBe(1);
  });

  it('la copia de seguridad rechaza puntos que no son números', () => {
    const bad = (points: unknown) => JSON.stringify({ app: 'rumbo', version: 1, exportedAt: 1, tables: { pointEvents: [{ id: 'x', day: DAY, kind: 'habit', refId: 'h', label: 'x', points, updatedAt: 1 }] } });
    expect(() => parseBackup(bad('abc'))).toThrow(/puntos/i);
    expect(() => parseBackup(bad(null))).toThrow(/puntos/i);
    expect(parseBackup(bad(10)).tables.pointEvents).toHaveLength(1);
  });
});

describe('recordatorios', () => {
  it('completar dos veces seguidas suma los puntos una sola vez', async () => {
    const r = await addReminder({ title: 'Algo', dueAt: Date.now() + 3_600_000 });
    if (!r.ok) throw new Error('no se creó');
    await Promise.all([completeReminderById(r.value.id), completeReminderById(r.value.id)]);
    expect(await pts()).toBe(5);
  });
});

void done;

describe('editar puntos con algo ya hecho', () => {
  it('cambiar los puntos de un hábito actualiza los de hoy, no los de días pasados', async () => {
    await toggleDailyHabit('seed:ejercicio', '2027-01-04');
    await toggleDailyHabit('seed:ejercicio', DAY);
    await updateHabit('seed:ejercicio', { points: 25 }, DAY);
    expect((await db.pointEvents.get(`habit:seed:ejercicio:${DAY}`))?.points).toBe(25);
    expect((await db.pointEvents.get('habit:seed:ejercicio:2027-01-04'))?.points).toBe(10);
  });

  it('cambiar los puntos de una meta ya hecha actualiza su evento y conserva el día', async () => {
    const g = await createGoal({ title: 'Meta', horizon: 'day', period: DAY, points: 7 });
    await setGoalDone(g.id, true);
    const before = await db.pointEvents.get(`goal:${g.id}`);
    const { updateGoal } = await import('../src/db/repo');
    await updateGoal(g.id, { points: 20 });
    const after = await db.pointEvents.get(`goal:${g.id}`);
    expect(after?.points).toBe(20);
    expect(after?.day).toBe(before?.day);
    expect(await pts()).toBe(20);
  });
});
