import type { Goal, GoalStatus } from './types';

export type GoalTree = Map<string | null, Goal[]>;

/** Agrupa metas vivas por padre, ordenadas por `order` y luego por fecha de creación. */
export function buildTree(goals: Goal[]): GoalTree {
  const tree: GoalTree = new Map();
  for (const g of goals) {
    if (g.deleted) continue;
    const list = tree.get(g.parentId) ?? [];
    list.push(g);
    tree.set(g.parentId, list);
  }
  for (const list of tree.values()) list.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  return tree;
}

export const clamp = (n: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));

/**
 * Progreso 0-100 de una meta.
 * - Con hijas y/o subtareas: media simple de todas ellas (cada hija pesa lo mismo
 *   que una subtarea). El progreso de las hijas es recursivo.
 * - Hoja sin subtareas: 100 si está hecha, si no el progreso manual.
 */
export function goalProgress(goal: Goal, tree: GoalTree, seen: Set<string> = new Set()): number {
  if (seen.has(goal.id)) return 0; // protección ante ciclos corruptos
  seen.add(goal.id);
  const values: number[] = [];
  for (const child of tree.get(goal.id) ?? []) values.push(goalProgress(child, tree, new Set(seen)));
  for (const s of goal.subtasks) values.push(s.done ? 100 : 0);
  if (values.length > 0) return values.reduce((a, b) => a + b, 0) / values.length;
  return goal.status === 'done' ? 100 : clamp(goal.manualProgress);
}

export function hasParts(goal: Goal, tree: GoalTree): boolean {
  return (tree.get(goal.id)?.length ?? 0) > 0 || goal.subtasks.length > 0;
}

/**
 * Estado visible. Con hijas/subtareas el estado se deriva del progreso:
 * 100 % → hecha; >0 → en curso; si no, el estado guardado (pendiente/reprogramada).
 */
export function derivedStatus(goal: Goal, tree: GoalTree): GoalStatus {
  if (!hasParts(goal, tree)) {
    if (goal.status === 'pending' && goal.manualProgress > 0) return 'doing';
    return goal.status;
  }
  const p = goalProgress(goal, tree);
  if (p >= 100) return 'done';
  if (p > 0) return 'doing';
  return goal.status === 'rescheduled' ? 'rescheduled' : 'pending';
}

export function descendants(goalId: string, tree: GoalTree): Goal[] {
  const out: Goal[] = [];
  const seen = new Set<string>([goalId]);
  const stack = [...(tree.get(goalId) ?? [])];
  while (stack.length) {
    const g = stack.pop()!;
    if (seen.has(g.id)) continue;
    seen.add(g.id);
    out.push(g);
    stack.push(...(tree.get(g.id) ?? []));
  }
  return out;
}

export function ancestors(goal: Goal, byId: Map<string, Goal>): Goal[] {
  const out: Goal[] = [];
  let cur = goal.parentId ? byId.get(goal.parentId) : undefined;
  while (cur && !out.includes(cur)) {
    out.push(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return out;
}
