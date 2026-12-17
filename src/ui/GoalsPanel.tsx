import { useMemo, useState, type ReactNode } from 'react';
import { useGoalTree } from '../db/hooks';
import { goalProgress } from '../lib/progress';
import { pct } from '../lib/format';
import { GOAL_NOUN } from '../lib/periods';
import { sortByPriority } from '../lib/priority';
import { hasPeriod, type Horizon } from '../lib/dates';
import type { Goal } from '../lib/types';
import { Button, PriorityLegend } from './kit';
import { GoalCard } from './GoalCard';
import { GoalForm } from './GoalForm';
import { Sprout } from './Art';
import { Icon } from './Icons';
import s from './goalspanel.module.css';

/** Resumen de una lista de metas: «2 de 5 cumplidas · 40 % de avance». Sin metas devuelve '' (el aviso de «vacío» lo da la lista, una sola vez). */
export function useGoalList(horizon: Horizon, period: string) {
  const { goals, tree, byId } = useGoalTree();
  // Las metas sin fecha válida (copias antiguas) salen en su horizonte con la etiqueta «Sin fecha» y el botón «Fijar fecha».
  const list = useMemo(() => goals.filter((g) => g.horizon === horizon && (g.period === period || !hasPeriod(horizon, g.period))), [goals, horizon, period]);
  const sorted = useMemo(() => sortByPriority(list, byId), [list, byId]);
  const overall = list.length ? list.reduce((acc, g) => acc + goalProgress(g, tree), 0) / list.length : 0;
  const done = list.filter((g) => goalProgress(g, tree) >= 100).length;
  return { goals, tree, byId, list, sorted, overall, done };
}

export const summaryText = (n: number, done: number, overall: number) =>
  n ? `${done} de ${n} cumplidas · ${pct(overall)} de avance` : '';

/** Lista de metas de un horizonte y periodo, con su botón «Nueva meta…». */
export function GoalsPanel({ horizon, period, withParent, empty, onNew }: { horizon: Horizon; period: string; withParent?: boolean; empty?: ReactNode | null; onNew?: () => void }) {
  const { goals, tree, byId, sorted, list } = useGoalList(horizon, period);
  const [formOpen, setFormOpen] = useState(false);
  const noun = GOAL_NOUN[horizon];
  return (
    <div className={s.panel}>
      {list.length > 1 && <PriorityLegend />}
      <div className={s.list} key={`${horizon}:${period}`}>
        {sorted.map((g: Goal) => (
          <GoalCard key={g.id} goal={g} tree={tree} byId={byId} parent={withParent && g.parentId ? byId.get(g.parentId) : undefined} showPeriod={false} />
        ))}
        {list.length === 0 && empty !== null && (
          <div className={s.empty}>
            <Sprout size={88} />
            <p>{empty ?? `Nada por aquí todavía. Una ${noun.one} clara vale más que diez vagas.`}</p>
          </div>
        )}
      </div>
      <Button variant="accent" block onClick={() => (onNew ? onNew() : setFormOpen(true))}>
        <Icon name="plus" size={20} strokeWidth={3} /> Nueva {noun.one}
      </Button>
      <GoalForm open={formOpen} onClose={() => setFormOpen(false)} goals={goals} defaults={{ horizon, period }} />
    </div>
  );
}
