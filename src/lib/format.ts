import { addDays, dayKeyOfTime, toDayKey, weekdayName } from './dates';

const pad = (n: number) => String(n).padStart(2, '0');
export const hhmm = (ms: number) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** "venció hace 2 h" · "hoy 20:00" · "mañana 09:00" · "vie 20:00". */
export function relativeDue(dueAt: number, now: number): string {
  if (dueAt <= now) {
    const mins = Math.floor((now - dueAt) / 60_000);
    if (mins < 1) return 'vence ahora';
    if (mins < 60) return `venció hace ${mins} min`;
    const h = Math.floor(mins / 60);
    if (h < 24) return `venció hace ${h} h`;
    const d = Math.floor(h / 24);
    return `venció hace ${d} día${d > 1 ? 's' : ''}`;
  }
  const today = toDayKey(new Date(now));
  const day = dayKeyOfTime(dueAt);
  if (day === today) return `hoy ${hhmm(dueAt)}`;
  if (day === addDays(today, 1)) return `mañana ${hhmm(dueAt)}`;
  const wd = weekdayName(new Date(dueAt).getDay()).slice(0, 3);
  return `${wd} ${day.slice(8)}/${day.slice(5, 7)} ${hhmm(dueAt)}`;
}

/** Valor para <input type="datetime-local"> en hora local. */
export function toLocalInput(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(v: string): number | null {
  if (!v) return null;
  const t = new Date(v).getTime();
  return Number.isFinite(t) ? t : null;
}

/** Atajos de reprogramación: en 1 h, esta noche, mañana por la mañana, lunes. */
export function quickSlots(now: number): Array<{ label: string; at: number }> {
  const d = new Date(now);
  const slots: Array<{ label: string; at: number }> = [{ label: 'En 1 hora', at: now + 3_600_000 }];
  const tonight = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 20, 0).getTime();
  if (tonight > now + 15 * 60_000) slots.push({ label: 'Esta noche 20:00', at: tonight });
  const tomorrow = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 9, 0).getTime();
  slots.push({ label: 'Mañana 09:00', at: tomorrow });
  const daysToMon = ((8 - d.getDay()) % 7) || 7;
  slots.push({ label: 'Lunes 09:00', at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + daysToMon, 9, 0).getTime() });
  return slots;
}

/** Espacio fino que no se parte de línea (U+202F): separa la cifra del símbolo sin que «45» y «%» queden en líneas distintas. */
export const THIN_SPACE = '\u202f';

/** Porcentaje con un solo formato en toda la app, en texto y para lectores de pantalla: «45 %». */
export const pct = (n: number): string => `${Math.round(Number.isFinite(n) ? n : 0)}${THIN_SPACE}%`;

/** Horas 00–23 para el selector de 24 horas. */
export const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));

/** Minutos de 5 en 5; si el valor actual no es múltiplo de 5 (p. ej. «en 1 hora» a las 15:32), también se ofrece. */
export function minuteOptions(current?: string): string[] {
  const base = Array.from({ length: 12 }, (_, i) => pad(i * 5));
  if (current && /^\d{2}$/.test(current) && !base.includes(current)) return [...base, current].sort();
  return base;
}

/** «22:00» → { h: '22', m: '00' }. Un valor inválido cae en la hora por defecto. */
export function splitTime(v: string, fallback = '22:00'): { h: string; m: string } {
  const ok = /^([01]\d|2[0-3]):([0-5]\d)$/.test(v) ? v : fallback;
  const [h, m] = ok.split(':');
  return { h, m };
}

