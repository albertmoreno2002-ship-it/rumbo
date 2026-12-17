import { db } from './db';
import { DEFAULT_GOAL_POINTS } from '../lib/points';
import type { Category, Goal, Habit, Priority, Reminder } from '../lib/types';
import type { Horizon } from '../lib/dates';
import { addDays, timeOnDay, toDayKey } from '../lib/dates';

// IDs deterministas + updatedAt = 0: si dos dispositivos siembran los mismos
// datos, la sincronización los fusiona en lugar de duplicarlos, y cualquier
// edición real (updatedAt > 0) siempre gana sobre la semilla.
type Seed = { id: string; title: string; why?: string; horizon: Horizon; period: string; parent?: string; cat: Category };

const Y = '2027';
const seeds: Seed[] = [
  // ── Metas anuales ──
  { id: 'paris', title: 'Viajar a París', horizon: 'year', period: Y, cat: 'viajes', why: 'Quiero caminar por esa ciudad y demostrarme que mis ahorros tienen destino.' },
  { id: 'camara', title: 'Comprarme una cámara', horizon: 'year', period: Y, cat: 'creatividad', why: 'Para crear con calidad, y que mi trabajo se vea como lo imagino.' },
  { id: 'clientes-fijos', title: 'Conseguir clientes fijos', horizon: 'year', period: Y, cat: 'negocio', why: 'Ingresos estables para vivir con calma y crecer sin miedo.' },
  { id: 'mudanza', title: 'Mudarme', horizon: 'year', period: Y, cat: 'hogar', why: 'Un espacio mío, ordenado y con luz, donde dé gusto empezar el día.' },
  { id: 'auto', title: 'Comprar un auto', horizon: 'year', period: Y, cat: 'dinero', why: 'Libertad para moverme, llevar mi equipo y llegar a mis clientes.' },
  { id: 'cinco-clientes', title: 'Tener 5 clientes a la semana', horizon: 'year', period: Y, cat: 'negocio', why: 'Una agenda llena que demuestre que lo que hago tiene demanda.' },
  { id: 'ingles', title: 'Mejorar mi inglés', horizon: 'year', period: Y, cat: 'idiomas', why: 'Para trabajar con marcas de fuera y viajar sin traductor.' },
  { id: 'peso', title: 'Subir de peso', horizon: 'year', period: Y, cat: 'salud', why: 'Quiero sentirme fuerte, con energía y sin cansarme a media tarde.' },
  { id: 'resistencia', title: 'Tener más resistencia', horizon: 'year', period: Y, cat: 'salud', why: 'Aguantar jornadas largas y disfrutar el movimiento sin quedarme sin aire.' },
  { id: 'agencia', title: 'Hacer realidad mi agencia de publicidad', horizon: 'year', period: Y, cat: 'negocio', why: 'Es el proyecto que me da sentido: crear ideas, equipo y mi propia marca.' },

  // ── Mensuales y semanales ──
  { id: 'paris-m3', title: 'Ahorrar 800 € para el viaje', horizon: 'month', period: '2027-03', parent: 'paris', cat: 'dinero' },
  { id: 'paris-w12', title: 'Apartar 100 € esta semana', horizon: 'week', period: '2027-W12', parent: 'paris-m3', cat: 'dinero' },
  { id: 'paris-m5', title: 'Reservar vuelo y alojamiento', horizon: 'month', period: '2027-05', parent: 'paris', cat: 'viajes' },
  { id: 'paris-w19', title: 'Comparar vuelos y hoteles', horizon: 'week', period: '2027-W19', parent: 'paris-m5', cat: 'viajes' },

  { id: 'camara-m2', title: 'Elegir modelo y presupuesto', horizon: 'month', period: '2027-02', parent: 'camara', cat: 'creatividad' },
  { id: 'camara-w6', title: 'Comparar 3 modelos', horizon: 'week', period: '2027-W06', parent: 'camara-m2', cat: 'creatividad' },
  { id: 'camara-m4', title: 'Comprar la cámara', horizon: 'month', period: '2027-04', parent: 'camara', cat: 'creatividad' },

  { id: 'cf-m1', title: 'Definir mi oferta y precios', horizon: 'month', period: '2027-01', parent: 'clientes-fijos', cat: 'negocio' },
  { id: 'cf-w2', title: 'Escribir mi oferta en una página', horizon: 'week', period: '2027-W02', parent: 'cf-m1', cat: 'negocio' },
  { id: 'cf-m3', title: 'Cerrar los primeros 3 clientes fijos', horizon: 'month', period: '2027-03', parent: 'clientes-fijos', cat: 'negocio' },

  { id: 'mud-m6', title: 'Buscar piso', horizon: 'month', period: '2027-06', parent: 'mudanza', cat: 'hogar' },
  { id: 'mud-m8', title: 'Hacer la mudanza', horizon: 'month', period: '2027-08', parent: 'mudanza', cat: 'hogar' },

  { id: 'auto-m7', title: 'Ahorrar la entrada', horizon: 'month', period: '2027-07', parent: 'auto', cat: 'dinero' },

  { id: 'c5-m1', title: 'Crear mi rutina de prospección', horizon: 'month', period: '2027-01', parent: 'cinco-clientes', cat: 'negocio' },
  { id: 'c5-w3', title: 'Contactar a 10 negocios', horizon: 'week', period: '2027-W03', parent: 'c5-m1', cat: 'negocio' },

  { id: 'ing-m1', title: '30 minutos de inglés al día', horizon: 'month', period: '2027-01', parent: 'ingles', cat: 'idiomas' },
  { id: 'ing-w2', title: '5 sesiones de 30 minutos', horizon: 'week', period: '2027-W02', parent: 'ing-m1', cat: 'idiomas' },

  { id: 'peso-m1', title: 'Plan de comidas y +0,5 kg', horizon: 'month', period: '2027-01', parent: 'peso', cat: 'salud' },
  { id: 'peso-w2', title: 'Preparar el menú semanal', horizon: 'week', period: '2027-W02', parent: 'peso-m1', cat: 'salud' },

  { id: 'res-m2', title: 'Correr 5 km sin parar', horizon: 'month', period: '2027-02', parent: 'resistencia', cat: 'salud' },
  { id: 'res-w5', title: '3 salidas a correr', horizon: 'week', period: '2027-W05', parent: 'res-m2', cat: 'salud' },

  { id: 'ag-m2', title: 'Nombre, logo y portafolio', horizon: 'month', period: '2027-02', parent: 'agencia', cat: 'negocio' },
  { id: 'ag-w7', title: 'Reunir 5 trabajos para el portafolio', horizon: 'week', period: '2027-W07', parent: 'ag-m2', cat: 'negocio' },
  { id: 'ag-m6', title: 'Lanzar la web de la agencia', horizon: 'month', period: '2027-06', parent: 'agencia', cat: 'negocio' },
];

// Las hijas heredan la importancia de su meta anual.
const PRIORITY_SEED: Record<string, Priority> = {
  agencia: 'high', 'clientes-fijos': 'high', 'cinco-clientes': 'high',
  paris: 'mid', camara: 'mid', mudanza: 'mid', ingles: 'mid', peso: 'mid',
  resistencia: 'low', auto: 'low',
};

export function buildSeedGoals(): Goal[] {
  const id = (s: string) => `seed:${s}`;
  return seeds.map((s, i) => ({
    id: id(s.id),
    title: s.title,
    why: s.why ?? '',
    horizon: s.horizon,
    period: s.period,
    parentId: s.parent ? id(s.parent) : null,
    category: s.cat,
    points: DEFAULT_GOAL_POINTS[s.horizon],
    manualProgress: 0,
    status: 'pending',
    subtasks: [],
    order: i,
    ...(PRIORITY_SEED[s.id] ? { priority: PRIORITY_SEED[s.id] } : {}),
    createdAt: 0,
    updatedAt: 0,
  }));
}

export function buildSeedHabits(): Habit[] {
  const mk = (id: string, name: string, kind: 'daily' | 'weekly', points: number, target: number, icon: string, order: number, group?: string): Habit => ({
    id: `seed:${id}`, name, kind, points, target, icon, order, ...(group ? { group } : {}), createdAt: 0, updatedAt: 0,
  });
  const G = ORDEN_GROUP;
  return [
    mk('ejercicio', 'Ejercicio', 'daily', 10, 1, 'dumbbell', 0),
    // «Orden (espacio y cosas)» se divide por zonas; cada una suma por separado.
    mk('orden-ropa', 'Ropa', 'daily', 3, 1, 'shirt', 1.1, G),
    mk('orden-cosas', 'Organizar', 'daily', 3, 1, 'box', 1.2, G),
    mk('orden-limpieza', 'Limpieza', 'daily', 3, 1, 'broom', 1.3, G),
    mk('orden-bano', 'Baño', 'daily', 3, 1, 'bath', 1.4, G),
    mk('orden-cocina', 'Cocina', 'daily', 3, 1, 'pot', 1.5, G),
    mk('orden-cuarto', 'Cuarto', 'daily', 3, 1, 'bed', 1.6, G),
    mk('organizacion', 'Organización (planificar y cumplir)', 'daily', 10, 1, 'list', 2),
    mk('videos', 'Crear videos', 'weekly', 30, 3, 'video', 3),
    mk('fotos', 'Tomar fotos', 'weekly', 20, 3, 'camera', 4),
    mk('prospectar', 'Prospectar clientes', 'weekly', 40, 5, 'send', 5),
  ];
}

export const ORDEN_GROUP = 'Casa';
/** Nombre anterior del grupo; `migrateData` lo renombra. */
export const LEGACY_ORDEN_GROUP = 'Orden y espacios';

/** Dispositivos que ya sembraron el hábito único «Orden»: lo archiva y añade las zonas (una sola vez). */
export async function migrateOrdenSplit(): Promise<void> {
  if (await db.settings.get('local:orden-split')) return;
  await db.transaction('rw', [db.habits, db.settings], async () => {
    const old = await db.habits.get('seed:orden');
    if (old && !old.archived && !old.deleted) {
      for (const h of buildSeedHabits().filter((x) => x.group)) {
        if (!(await db.habits.get(h.id))) await db.habits.put(h);
      }
      await db.habits.update('seed:orden', { archived: true, updatedAt: Date.now() });
    }
    await db.settings.put({ key: 'local:orden-split', value: true, updatedAt: Date.now() });
  });
}

export function buildSeedReminders(nowMs = Date.now()): Reminder[] {
  const today = toDayKey(new Date(nowMs));
  const tomorrow = addDays(today, 1);
  const mk = (id: string, title: string, dueAt: number, goalId: string | null): Reminder => ({
    id: `seed:${id}`, title, goalId, dueAt, status: 'open', points: 5, createdAt: 0, updatedAt: 0,
    history: [{ at: nowMs, action: 'created', to: dueAt }],
  });
  const later = Math.max(nowMs + 3_600_000, timeOnDay(today, '20:00'));
  return [
    mk('rem-plan', 'Planificar 2027 con calma', later, 'seed:agencia'),
    mk('rem-ingles', '30 min de inglés', timeOnDay(tomorrow, '09:00'), 'seed:ingles'),
  ];
}

/** Siembra una sola vez por dispositivo y solo si la base está vacía. */
/** `blank`: perfil de invitado, que empieza vacío (sin metas ni hábitos de ejemplo). */
export async function seedIfNeeded(opts: { blank?: boolean } = {}): Promise<boolean> {
  const done = await db.settings.get('local:seeded');
  if (done) {
    if (!opts.blank) await migrateOrdenSplit();
    return false;
  }
  const empty = !opts.blank && (await db.goals.count()) === 0 && (await db.habits.count()) === 0;
  await db.transaction('rw', [db.goals, db.habits, db.reminders, db.settings], async () => {
    if (empty) {
      await db.goals.bulkPut(buildSeedGoals());
      await db.habits.bulkPut(buildSeedHabits());
      await db.reminders.bulkPut(buildSeedReminders());
    }
    await db.settings.put({ key: 'local:seeded', value: true, updatedAt: Date.now() });
  });
  if (!opts.blank) await migrateOrdenSplit();
  return empty;
}
