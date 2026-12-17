import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useGoalTree } from '../db/hooks';
import { goalProgress } from '../lib/progress';
import { toDayKey, periodKeyFor, HORIZONS, type Horizon } from '../lib/dates';
import { Button, PriorityLegend } from '../ui/kit';
import { sortByPriority } from '../lib/priority';
import { GoalCard } from '../ui/GoalCard';
import { GoalForm } from '../ui/GoalForm';
import { PeriodStepper } from '../ui/PeriodStepper';
import { Mountains, Sprout } from '../ui/Art';
import { Icon } from '../ui/Icons';
import s from './metas.module.css';

const TAB_LABEL: Record<Horizon, string> = { year: 'Año', month: 'Mes', week: 'Semana', day: 'Hoy' };
const NOUN: Record<Horizon, string> = { year: 'anual', month: 'mensual', week: 'semanal', day: 'del día' };

/** El tablero arranca en 2027; antes de esa fecha, mes y semana empiezan en enero de 2027. */
export function defaultPeriod(h: Horizon, today = toDayKey()): string {
  if (h === 'year') return String(Math.max(2027, Number(today.slice(0, 4))));
  if (h === 'day') return today;
  return periodKeyFor(h, today < '2027-01-01' ? '2027-01-04' : today);
}

export function Metas() {
  const [params, setParams] = useSearchParams();
  const h = (HORIZONS.includes(params.get('h') as Horizon) ? params.get('h') : 'year') as Horizon;
  const period = params.get('p') ?? defaultPeriod(h);
  const { goals, tree, byId } = useGoalTree();
  const [formOpen, setFormOpen] = useState(false);

  const go = (nh: Horizon, np?: string) => setParams({ h: nh, p: np ?? defaultPeriod(nh) }, { replace: true });

  const list = useMemo(() => goals.filter((g) => g.horizon === h && g.period === period), [goals, h, period]);
  const sorted = useMemo(() => sortByPriority(list, byId), [list, byId]);
  const overall = list.length ? list.reduce((acc, g) => acc + goalProgress(g, tree), 0) / list.length : 0;
  const doneCount = list.filter((g) => goalProgress(g, tree) >= 100).length;

  return (
    <div>
      <section className={s.hero}>
        <div className={s.heroText}>
          <p className={s.kicker}>{h === 'year' ? 'Motherboard' : h === 'day' ? "Today's focus" : 'Tu rumbo'}</p>
          <PeriodStepper horizon={h} period={period} onChange={(p) => go(h, p)} big={h === 'year'} />
          <p className={s.sub}>
            {list.length ? `${doneCount} de ${list.length} cumplidas · ${Math.round(overall)} % de avance` : 'Aún no hay metas en este periodo.'}
          </p>
        </div>
        <div className={s.art} aria-hidden="true">{h === 'year' ? <Mountains size={120} /> : <Sprout size={96} />}</div>
      </section>

      <div className={s.folder} data-h={h}>
        <div className={s.tabs} role="tablist" aria-label="Horizonte">
          {HORIZONS.map((x) => (
            <button key={x} role="tab" type="button" aria-selected={h === x} className={`${s.tab} ${h === x ? s.on : ''}`} data-h={x} onClick={() => go(x)}>
              {TAB_LABEL[x]}
            </button>
          ))}
        </div>
        <div className={s.panel} role="tabpanel">
          {list.length > 1 && <PriorityLegend />}
          <div className={s.list}>
            <AnimatePresence mode="popLayout">
              {sorted.map((g) => (
                <GoalCard key={g.id} goal={g} tree={tree} byId={byId} parent={g.parentId ? byId.get(g.parentId) : undefined} showPeriod={false} />
              ))}
            </AnimatePresence>
            {list.length === 0 && (
              <div className={s.empty}>
                <Sprout size={88} />
                <p>Nada por aquí todavía. Una meta {NOUN[h]} clara vale más que diez vagas.</p>
              </div>
            )}
          </div>
          <Button variant="accent" block onClick={() => setFormOpen(true)}>
            <Icon name="plus" size={20} strokeWidth={3} /> Nueva meta {NOUN[h]}
          </Button>
        </div>
      </div>

      <GoalForm open={formOpen} onClose={() => setFormOpen(false)} goals={goals} defaults={{ horizon: h, period }} />
    </div>
  );
}
