import { db, notifyLocalChange, SYNC_TABLES, keyOf, type SyncTable } from './db';

export interface Backup {
  app: 'rumbo';
  version: 1;
  exportedAt: number;
  tables: Record<SyncTable, Array<Record<string, unknown>>>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = (name: SyncTable) => (db as any)[name] as import('dexie').Table<Record<string, unknown>, string>;
const isLocalSetting = (t: SyncTable, r: Record<string, unknown>) => t === 'settings' && String(r.key).startsWith('local:');

export async function exportBackup(): Promise<Backup> {
  const tables = {} as Backup['tables'];
  for (const t of SYNC_TABLES) tables[t] = (await table(t).toArray()).filter((r) => !isLocalSetting(t, r));
  return { app: 'rumbo', version: 1, exportedAt: Date.now(), tables };
}

export const backupFileName = (ms = Date.now()) => `rumbo-copia-${new Date(ms).toISOString().slice(0, 10)}.json`;

/** Valida un archivo de copia de seguridad; lanza un Error en español si no sirve. */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  const b = data as Partial<Backup>;
  if (!b || b.app !== 'rumbo') throw new Error('Este archivo no es una copia de Rumbo.');
  if (b.version !== 1) throw new Error(`Versión de copia no soportada (${String(b.version)}).`);
  if (!b.tables || typeof b.tables !== 'object') throw new Error('La copia no contiene datos.');
  const tables = {} as Backup['tables'];
  for (const t of SYNC_TABLES) {
    const rows = (b.tables as Record<string, unknown>)[t];
    if (rows === undefined) { tables[t] = []; continue; }
    if (!Array.isArray(rows)) throw new Error(`La sección «${t}» está dañada.`);
    for (const r of rows) {
      if (!r || typeof r !== 'object' || typeof keyOf(t, r as { id?: string; key?: string }) !== 'string') throw new Error(`Hay un registro dañado en «${t}».`);
    }
    // Los puntos tienen que ser números: un texto o un null rompería la suma del marcador.
    if (t === 'pointEvents' || t === 'goals' || t === 'habits' || t === 'reminders') {
      for (const r of rows as Array<Record<string, unknown>>) {
        const p = r.points;
        const bad = t === 'pointEvents' ? typeof p !== 'number' || !Number.isFinite(p) : p !== undefined && (typeof p !== 'number' || !Number.isFinite(p));
        if (bad) throw new Error(`Hay puntos que no son números en «${t}». La copia está dañada.`);
      }
    }
    if (t === 'rewards' || t === 'redemptions') {
      for (const r of rows as Array<Record<string, unknown>>) {
        if (typeof r.cost !== 'number' || !Number.isFinite(r.cost)) throw new Error(`Hay un coste que no es número en «${t}». La copia está dañada.`);
      }
    }
    tables[t] = rows as Array<Record<string, unknown>>;
  }
  return { app: 'rumbo', version: 1, exportedAt: Number(b.exportedAt) || 0, tables };
}

/**
 * merge: conserva lo local y solo trae lo más reciente (por updatedAt).
 * replace: borra todo lo local y deja exactamente lo de la copia.
 */
export async function importBackup(b: Backup, mode: 'merge' | 'replace'): Promise<{ imported: number }> {
  let imported = 0;
  await db.transaction('rw', SYNC_TABLES.map((t) => table(t)), async () => {
    for (const t of SYNC_TABLES) {
      const tb = table(t);
      if (mode === 'replace') {
        const keep = t === 'settings' ? (await tb.toArray()).filter((r) => isLocalSetting(t, r)) : [];
        await tb.clear();
        if (keep.length) await tb.bulkPut(keep);
      }
      for (const r of b.tables[t]) {
        if (isLocalSetting(t, r)) continue;
        const cur = await tb.get(keyOf(t, r as { id?: string; key?: string }));
        if (mode === 'replace' || !cur || Number(r.updatedAt ?? 0) >= Number(cur.updatedAt ?? 0)) {
          await tb.put(r);
          imported++;
        }
      }
    }
  });
  notifyLocalChange();
  return { imported };
}

export function downloadJson(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
