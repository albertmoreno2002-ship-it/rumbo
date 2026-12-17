import { describe, expect, it } from 'vitest';
import { buildTree, derivedStatus, descendants, goalProgress } from '../src/lib/progress';
import { goal } from './factories';

describe('progreso padre-hijo', () => {
  it('una hoja usa el progreso manual', () => {
    const g = goal({ manualProgress: 40 });
    expect(goalProgress(g, buildTree([g]))).toBe(40);
  });
  it('una hoja hecha vale 100 aunque el manual diga otra cosa', () => {
    const g = goal({ status: 'done', manualProgress: 10 });
    expect(goalProgress(g, buildTree([g]))).toBe(100);
  });
  it('el padre es la media de sus hijas', () => {
    const p = goal({ id: 'p' });
    const a = goal({ parentId: 'p', status: 'done' });
    const b = goal({ parentId: 'p', manualProgress: 50 });
    const c = goal({ parentId: 'p' });
    expect(goalProgress(p, buildTree([p, a, b, c]))).toBeCloseTo(50);
  });
  it('es recursivo: abuelo → padre → hija', () => {
    const root = goal({ id: 'root' });
    const mid = goal({ id: 'mid', parentId: 'root' });
    const leaf1 = goal({ parentId: 'mid', status: 'done' });
    const leaf2 = goal({ parentId: 'mid' });
    const other = goal({ parentId: 'root', status: 'done' });
    // mid = 50, other = 100 → root = 75
    expect(goalProgress(root, buildTree([root, mid, leaf1, leaf2, other]))).toBe(75);
  });
  it('las subtareas cuentan igual que las hijas', () => {
    const p = goal({ id: 'p', subtasks: [{ id: 's1', title: 'a', done: true }, { id: 's2', title: 'b', done: false }] });
    expect(goalProgress(p, buildTree([p]))).toBe(50);
    const child = goal({ parentId: 'p', status: 'done' });
    // (100 hija + 100 + 0 subtareas) / 3
    expect(goalProgress(p, buildTree([p, child]))).toBeCloseTo(66.67, 1);
  });
  it('ignora hijas borradas', () => {
    const p = goal({ id: 'p' });
    const a = goal({ parentId: 'p', status: 'done' });
    const b = goal({ parentId: 'p', deleted: true });
    expect(goalProgress(p, buildTree([p, a, b]))).toBe(100);
  });
  it('no entra en bucle con datos cíclicos', () => {
    const a = goal({ id: 'a', parentId: 'b' });
    const b = goal({ id: 'b', parentId: 'a' });
    expect(() => goalProgress(a, buildTree([a, b]))).not.toThrow();
  });
  it('el estado del padre se deriva del progreso', () => {
    const p = goal({ id: 'p' });
    const a = goal({ parentId: 'p' });
    const b = goal({ parentId: 'p' });
    expect(derivedStatus(p, buildTree([p, a, b]))).toBe('pending');
    const a2 = { ...a, status: 'done' as const };
    expect(derivedStatus(p, buildTree([p, a2, b]))).toBe('doing');
    const b2 = { ...b, status: 'done' as const };
    expect(derivedStatus(p, buildTree([p, a2, b2]))).toBe('done');
  });
  it('descendants devuelve todos los niveles', () => {
    const r = goal({ id: 'r' });
    const m = goal({ id: 'm', parentId: 'r' });
    const l = goal({ id: 'l', parentId: 'm' });
    expect(descendants('r', buildTree([r, m, l])).map((g) => g.id).sort()).toEqual(['l', 'm']);
  });
});
