import { db, notifyLocalChange } from './db';
import { LEGACY_ORDEN_GROUP, ORDEN_GROUP } from './seed';

/** Quita la frase en inglés que traía el dato de ejemplo («Today's focus: constancia.»). */
export const stripEnglishFocus = (why: string): string => why.replace(/\s*Today['’]s focus:[^.]*\.?/i, '').trim();

/**
 * Migraciones de datos que no pierden nada y se pueden repetir sin efecto:
 *  1. El grupo de hábitos «Orden y espacios» pasa a llamarse «Casa».
 *  2. Se quita el inglés de las descripciones de metas (solo esa frase; el resto del texto se respeta).
 * (El esquema de IndexedDB v2 —tablas de recompensas— lo aplica Dexie al abrir la base.)
 */
export async function migrateData(): Promise<{ habits: number; goals: number }> {
  let habits = 0;
  let goals = 0;
  await db.transaction('rw', [db.habits, db.goals], async () => {
    const t = Date.now();
    for (const h of await db.habits.toArray()) {
      if (h.group === LEGACY_ORDEN_GROUP) {
        await db.habits.update(h.id, { group: ORDEN_GROUP, updatedAt: t });
        habits++;
      }
    }
    for (const g of await db.goals.toArray()) {
      if (/Today['’]s focus/i.test(g.why)) {
        await db.goals.update(g.id, { why: stripEnglishFocus(g.why), updatedAt: t });
        goals++;
      }
    }
  });
  if (habits || goals) notifyLocalChange();
  return { habits, goals };
}
