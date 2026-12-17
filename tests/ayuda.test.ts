import { describe, expect, it } from 'vitest';
import { HELP_STEPS, TOUR_SCREENS, TOUR_STORAGE_KEY, readTour, writeTour } from '../src/lib/ayuda';
import { INSTALL_HINT, isIOSDevice, needsInstallForNotifications } from '../src/lib/notify';

describe('ayuda y recorrido', () => {
  it('«Cómo funciona» tiene 4 pasos: Año, Mes, Semana, Hoy', () => {
    expect(HELP_STEPS.map((s) => s.title)).toEqual(['Año', 'Mes', 'Semana', 'Hoy']);
    expect(HELP_STEPS.map((s) => s.n)).toEqual([1, 2, 3, 4]);
    expect(HELP_STEPS.map((s) => s.to)).toEqual(['/anio', '/mes', '/semana', '/hoy']);
  });
  it('el recorrido de primera vez tiene 3 pantallas, en español y sin culpa', () => {
    expect(TOUR_SCREENS).toHaveLength(3);
    const texto = TOUR_SCREENS.map((s) => `${s.title} ${s.text}`).join(' ');
    expect(texto).not.toMatch(/\b(Done|Start|Reschedule|points)\b/);
    expect(texto).toMatch(/no resta/);
  });
});


const memoria = () => {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
};

describe('el recorrido solo sale la primera vez', () => {
  it('sin marca es la primera vez', () => {
    expect(readTour(memoria())).toBeNull();
  });
  it('al verlo o saltarlo se guarda en localStorage y no vuelve a salir', () => {
    const m = memoria();
    writeTour('saltado', m);
    expect(m.data.get(TOUR_STORAGE_KEY)).toBe('saltado');
    expect(readTour(m)).toBe('saltado');
    writeTour('visto', m);
    expect(readTour(m)).toBe('visto');
  });
  it('un valor raro se trata como primera vez; un almacenamiento roto, como ya visto', () => {
    const m = memoria();
    m.data.set(TOUR_STORAGE_KEY, 'xx');
    expect(readTour(m)).toBeNull();
    const roto = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => {} };
    expect(readTour(roto)).toBe('visto');
    expect(() => writeTour('visto', roto)).not.toThrow();
  });
});

describe('notificaciones en iPhone', () => {
  it('detecta iPhone y iPad (también el iPad que se presenta como Mac)', () => {
    expect(isIOSDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe(true);
    expect(isIOSDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
    expect(isIOSDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
    expect(isIOSDevice('Mozilla/5.0 (Linux; Android 14)')).toBe(false);
  });
  it('solo pide instalar si es iPhone y la app no está en la pantalla de inicio', () => {
    expect(needsInstallForNotifications(true, false)).toBe(true);
    expect(needsInstallForNotifications(true, true)).toBe(false);
    expect(needsInstallForNotifications(false, false)).toBe(false);
  });
  it('el aviso es el texto pedido', () => {
    expect(INSTALL_HINT).toBe('Para recibir avisos, añade Rumbo a la pantalla de inicio desde Safari.');
  });
});
