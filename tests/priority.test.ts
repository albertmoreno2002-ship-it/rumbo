import { describe, expect, it } from 'vitest';
import { effectivePriority, reminderPriority, sortByPriority } from '../src/lib/priority';
import { goal, reminder } from './factories';

const NOW = new Date(2027, 2, 24, 12, 0).getTime();
const H = 3_600_000;

describe('importancia', () => {
  it('usa la propia, hereda de la madre y por defecto es media', () => {
    const root = goal({ id: 'r', priority: 'high' });
    const mid = goal({ id: 'm', parentId: 'r' });
    const leaf = goal({ id: 'l', parentId: 'm' });
    const own = goal({ id: 'o', parentId: 'r', priority: 'low' });
    const lone = goal({ id: 'x' });
    const by = new Map([root, mid, leaf, own, lone].map((g) => [g.id, g]));
    expect(effectivePriority(leaf, by)).toBe('high');
    expect(effectivePriority(own, by)).toBe('low');
    expect(effectivePriority(lone, by)).toBe('mid');
  });
  it('no se cuelga con ciclos', () => {
    const a = goal({ id: 'a', parentId: 'b' });
    const b = goal({ id: 'b', parentId: 'a' });
    expect(effectivePriority(a, new Map([a, b].map((g) => [g.id, g])))).toBe('mid');
  });
  it('ordena alta → media → baja y respeta el orden manual', () => {
    const a = goal({ id: 'a', priority: 'low', order: 1 });
    const b = goal({ id: 'b', priority: 'high', order: 3 });
    const c = goal({ id: 'c', priority: 'high', order: 2 });
    const d = goal({ id: 'd', order: 0 });
    const by = new Map([a, b, c, d].map((g) => [g.id, g]));
    expect(sortByPriority([a, b, c, d], by).map((g) => g.id)).toEqual(['c', 'b', 'd', 'a']);
  });
  it('urgencia de recordatorios: vencido alta, hoy media, futuro baja', () => {
    expect(reminderPriority(reminder({ dueAt: NOW - H }), NOW)).toBe('high');
    expect(reminderPriority(reminder({ dueAt: NOW + H }), NOW)).toBe('mid');
    expect(reminderPriority(reminder({ dueAt: NOW + 48 * H }), NOW)).toBe('low');
  });
});
