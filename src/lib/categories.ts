import type { Category } from './types';

export const CATEGORY_META: Record<Category, { label: string; color: string }> = {
  viajes: { label: 'Viajes', color: '#9fd3da' },
  creatividad: { label: 'Creatividad', color: '#ffb3d1' },
  negocio: { label: 'Negocio', color: '#ffd96b' },
  dinero: { label: 'Dinero', color: '#b9de9c' },
  hogar: { label: 'Hogar', color: '#f3c4a2' },
  salud: { label: 'Salud', color: '#c7bdf2' },
  idiomas: { label: 'Idiomas', color: '#9fdcc0' },
};
