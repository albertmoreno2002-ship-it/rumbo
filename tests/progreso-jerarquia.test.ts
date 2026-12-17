import { describe, expect, it } from 'vitest';
import { buildTree, derivedStatus, goalProgress } from '../src/lib/progress';
import { goal } from './factories';

describe('progreso año → mes → semana', () => {
  const anio = goal({ id: 'A', horizon: 'year', period: '2027' });
  const m1 = goal({ id: 'M1', horizon: 'month', period: '2027-01', parentId: 'A' });
  const m2 = goal({ id: 'M2', horizon: 'month', period: '2027-02', parentId: 'A' });
  const s1 = goal({ id: 'S1', horizon: 'week', period: '2027-W01', parentId: 'M1', status: 'done' });
  const s2 = goal({ id: 'S2', horizon: 'week', period: '2027-W02', parentId: 'M1', manualProgress: 50 });

  it('la meta anual promedia sus metas mensuales, que a su vez promedian sus semanales', () => {
    const tree = buildTree([anio, m1, m2, s1, s2]);
    expect(goalProgress(m1, tree)).toBe(75); // (100 + 50) / 2
    expect(goalProgress(m2, tree)).toBe(0);
    expect(goalProgress(anio, tree)).toBe(37.5); // (75 + 0) / 2
  });
  it('al completar la última semana, el mes y el año suben', () => {
    const tree = buildTree([anio, m1, m2, { ...s1 }, { ...s2, status: 'done' }]);
    expect(goalProgress(m1, tree)).toBe(100);
    expect(derivedStatus(m1, tree)).toBe('done');
    expect(goalProgress(anio, tree)).toBe(50);
    expect(derivedStatus(anio, tree)).toBe('doing');
  });
  it('las metas borradas no cuentan en el progreso del padre', () => {
    const borrada = goal({ id: 'S3', horizon: 'week', parentId: 'M1', deleted: true });
    const tree = buildTree([anio, m1, s1, s2, borrada]);
    expect(goalProgress(m1, tree)).toBe(75);
    expect(tree.get('M1')).toHaveLength(2);
  });
  it('el número de metas mensuales de una anual sale del árbol', () => {
    const tree = buildTree([anio, m1, m2, s1]);
    expect(tree.get('A')).toHaveLength(2);
    expect(tree.get('M1')).toHaveLength(1);
  });
  it('subtareas y metas hijas pesan igual', () => {
    const p = goal({ id: 'P', subtasks: [{ id: 's', title: 'x', done: true }] });
    const h = goal({ id: 'H', parentId: 'P' });
    expect(goalProgress(p, buildTree([p, h]))).toBe(50);
  });
});
