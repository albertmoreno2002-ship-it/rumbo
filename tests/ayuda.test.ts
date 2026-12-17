import { describe, expect, it } from 'vitest';
import { HELP_STEPS, TOUR_SCREENS } from '../src/lib/ayuda';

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
