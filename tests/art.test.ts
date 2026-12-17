import { describe, expect, it } from 'vitest';
import { artFor, artMatch } from '../src/lib/artFor';

describe('dibujo según el tema', () => {
  it('las metas de ejemplo tienen un dibujo intuitivo', () => {
    expect(artFor('Viajar a París', 'viajes')).toBe('plane');
    expect(artFor('Comprarme una cámara', 'creatividad')).toBe('camera');
    expect(artFor('Conseguir clientes fijos', 'negocio')).toBe('briefcase');
    expect(artFor('Mudarme', 'hogar')).toBe('house');
    expect(artFor('Comprar un auto', 'dinero')).toBe('car');
    expect(artFor('Mejorar mi inglés', 'idiomas')).toBe('speech');
    expect(artFor('Subir de peso', 'salud')).toBe('pizza');
    expect(artFor('Tener más resistencia', 'salud')).toBe('dumbbell');
    expect(artFor('Salir a correr', 'salud')).toBe('sneaker');
    expect(artFor('Hacer realidad mi agencia de publicidad', 'negocio')).toBe('megaphone');
  });
  it('hábitos y tareas habituales', () => {
    expect(artFor('Ejercicio', 'salud')).toBe('dumbbell');
    expect(artFor('Crear videos')).toBe('clapper');
    expect(artFor('Tomar fotos')).toBe('camera');
    expect(artFor('Ahorrar 800 € para el viaje', 'dinero')).toBe('coins');
  });
  it('los recordatorios usan su propio título antes que el de la meta', () => {
    expect(artMatch('Planificar 2027 con calma')).toBe('calendar');
    expect(artMatch('Reservar vuelo y alojamiento')).toBe('plane');
    expect(artMatch('Algo raro')).toBeNull();
  });
  it('sin pistas usa la categoría, y sin categoría un brote', () => {
    expect(artFor('Algo raro', 'viajes')).toBe('plane');
    expect(artFor('Algo raro')).toBe('sprout');
  });
});
