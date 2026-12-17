import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db/db';
import { addReminder, bumpWeeklyHabit, completeReminderById, createGoal, createReward, deleteGoal, notDoneReminderById, redeemReward, rescheduleReminderById, setGoalDone, toggleDailyHabit } from '../src/db/repo';
import { buildSeedHabits } from '../src/db/seed';
import { levelFor, totalPoints } from '../src/lib/points';
import { balance } from '../src/lib/rewards';
import { timeOnDay } from '../src/lib/dates';

// Las cuatro reglas de puntos que no se pueden romper.
const HOY = '2027-01-05';
const SEMANA_OTRO_DIA = '2027-01-07';
const DIA_SIGUIENTE = '2027-01-06';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await db.habits.bulkPut(buildSeedHabits());
});

const total = async () => totalPoints(await db.pointEvents.toArray());

describe('regla 1: los hábitos suman puntos una vez al día', () => {
  it('marcar, desmarcar y volver a marcar el mismo día deja los puntos una sola vez', async () => {
    await toggleDailyHabit('seed:ejercicio', HOY);
    await toggleDailyHabit('seed:ejercicio', HOY);
    expect(await total()).toBe(0);
    await toggleDailyHabit('seed:ejercicio', HOY);
    expect(await total()).toBe(10);
    expect(await db.pointEvents.count()).toBe(1);
  });
  it('otro día suma otra vez, pero el mismo día no se duplica', async () => {
    await toggleDailyHabit('seed:ejercicio', HOY);
    await toggleDailyHabit('seed:ejercicio', DIA_SIGUIENTE);
    expect(await total()).toBe(20);
    expect((await db.pointEvents.toArray()).map((e) => e.day).sort()).toEqual([HOY, DIA_SIGUIENTE]);
  });
});

describe('regla 2: las metas semanales suman al alcanzar el objetivo', () => {
  it('«Crear videos» (3 veces, 30 puntos): nada antes del objetivo y 30 al llegar', async () => {
    await bumpWeeklyHabit('seed:videos', 1, HOY);
    await bumpWeeklyHabit('seed:videos', 1, HOY);
    expect(await total()).toBe(0);
    const ultima = await bumpWeeklyHabit('seed:videos', 1, SEMANA_OTRO_DIA);
    expect(ultima).toEqual({ points: 30, reached: true });
    expect(await total()).toBe(30);
  });
  it('pasarse del objetivo no vuelve a sumar', async () => {
    for (let i = 0; i < 5; i++) await bumpWeeklyHabit('seed:videos', 1, HOY);
    expect(await total()).toBe(30);
    expect(await db.pointEvents.count()).toBe(1);
  });
});

describe('regla 3: los recordatorios hechos suman +5', () => {
  async function crear() {
    const r = await addReminder({ title: 'Llamar a un cliente', dueAt: timeOnDay(HOY, '18:00') });
    if (!r.ok) throw new Error('no se creó');
    return r.value.id;
  }
  it('hecho suma +5, una sola vez', async () => {
    const id = await crear();
    await completeReminderById(id);
    await completeReminderById(id);
    expect(await total()).toBe(5);
  });
  it('reprogramar NO suma puntos y el recordatorio sigue abierto con la fecha nueva', async () => {
    const id = await crear();
    const nueva = timeOnDay(DIA_SIGUIENTE, '09:00');
    const res = await rescheduleReminderById(id, nueva);
    expect(res.ok).toBe(true);
    expect(await total()).toBe(0);
    const r = await db.reminders.get(id);
    expect(r?.status).toBe('open');
    expect(r?.dueAt).toBe(nueva);
  });
  it('«No hecho» tampoco suma ni resta', async () => {
    const id = await crear();
    await notDoneReminderById(id, 'cansancio');
    expect(await total()).toBe(0);
    expect((await db.reminders.get(id))?.status).toBe('notdone');
  });
});

describe('regla 4: las recompensas no restan puntos', () => {
  it('canjear baja los disponibles, pero el total histórico y el nivel no se mueven', async () => {
    await toggleDailyHabit('seed:ejercicio', HOY);
    await bumpWeeklyHabit('seed:videos', 1, HOY); await bumpWeeklyHabit('seed:videos', 1, HOY); await bumpWeeklyHabit('seed:videos', 1, HOY);
    const antes = await db.pointEvents.toArray();
    expect(totalPoints(antes)).toBe(40);
    const nivelAntes = levelFor(totalPoints(antes)).level;
    const premio = await createReward({ name: 'Un café especial', cost: 25 });
    expect(await redeemReward(premio.id, HOY)).toMatchObject({ ok: true });
    const despues = await db.pointEvents.toArray();
    expect(despues).toEqual(antes); // el libro de puntos no se toca
    expect(totalPoints(despues)).toBe(40);
    expect(levelFor(totalPoints(despues)).level).toBe(nivelAntes);
    const b = balance(despues, await db.redemptions.toArray());
    expect(b).toMatchObject({ total: 40, spent: 25, available: 15 });
  });
});

describe('metas: eliminar y fijar fecha', () => {
  it('eliminar una meta la saca de las listas (borrado lógico) sin tocar otras', async () => {
    const a = await createGoal({ title: 'A', why: '', horizon: 'month', period: '2027-01', parentId: null, category: 'creatividad' });
    const b = await createGoal({ title: 'B', why: '', horizon: 'month', period: '2027-01', parentId: null, category: 'creatividad' });
    await deleteGoal(a.id);
    expect((await db.goals.get(a.id))?.deleted).toBe(true);
    expect((await db.goals.get(b.id))?.deleted).toBeFalsy();
    await setGoalDone(b.id, true);
    expect(await total()).toBeGreaterThan(0);
  });
});
