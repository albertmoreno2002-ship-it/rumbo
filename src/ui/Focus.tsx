import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useGoals, useSetting } from '../db/hooks';
import { pickMainGoal } from '../lib/plan';
import { saveDayPlan } from '../db/repo';
import type { DayPlan } from '../lib/types';
import type { DayKey } from '../lib/dates';
import { Card } from './kit';
import { Icon } from './Icons';
import { ArtBadge } from './ArtBadge';
import { artFor } from '../lib/artFor';
import { effectivePriority } from '../lib/priority';
import { useCelebrate } from './Celebrate';
import s from './focus.module.css';

export function useMainGoal(plan: DayPlan | undefined, day: DayKey) {
  const goals = useGoals();
  const settingId = useSetting<string | null>('mainGoalId', null);
  return pickMainGoal(goals, plan, settingId, day);
}

/** El «por qué» de la meta principal: lo primero que se lee al despertar. */
export function WhyCard({ plan, day, big, kicker = true }: { plan: DayPlan | undefined; day: DayKey; big?: boolean; kicker?: boolean }) {
  const goal = useMainGoal(plan, day);
  const goals = useGoals();
  if (!goal) return null;
  const imp = effectivePriority(goal, new Map(goals.map((g) => [g.id, g])));
  return (
    <Card imp={imp} className={`${s.why} ${big ? s.whyBig : ''}`}>
      <div className={s.whyTop}>
        <div>
          {kicker && <p className={s.whyKicker}>Tu meta principal</p>}
          <Link to={`/meta/${goal.id}`} className={s.whyTitle}>{goal.title}</Link>
        </div>
        <ArtBadge art={artFor(goal.title, goal.category)} imp={imp} size={big ? 88 : 68} />
      </div>
      <blockquote className={s.whyText}>{goal.why || 'Añade tu «por qué» en la meta: es lo que te mueve cuando cuesta.'}</blockquote>
      {plan?.intention && <p className={s.intent}><Icon name="flag" size={16} /> {plan.intention}</p>}
    </Card>
  );
}

/** Las 3 prioridades del día con marca de hecho. */
export function PriorityList({ plan, day, editable = true }: { plan: DayPlan | undefined; day: DayKey; editable?: boolean }) {
  const celebrate = useCelebrate();
  const items = plan?.priorities ?? [];
  async function toggle(i: number) {
    if (!plan || !editable) return;
    const done = [...plan.prioDone];
    while (done.length < items.length) done.push(false);
    done[i] = !done[i];
    await saveDayPlan(day, { prioDone: done });
    if (done[i]) celebrate({ label: 'Prioridad lista' });
  }
  if (items.length === 0) return null;
  return (
    <ol className={s.prios}>
      {items.map((p, i) => {
        const done = plan?.prioDone[i] ?? false;
        return (
          <li key={i}>
            <button type="button" className={`${s.prio} ${done ? s.prioDone : ''}`} onClick={() => void toggle(i)} aria-pressed={done} disabled={!editable} aria-label={`${done ? 'Desmarcar' : 'Marcar como hecha'} la prioridad ${i + 1}: ${p}`}>
              <span className={s.num}>{done ? <Icon name="check" size={18} strokeWidth={3.4} /> : i + 1}</span>
              <motion.span className={s.prioText} animate={{ opacity: done ? 0.55 : 1 }}>{p}</motion.span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
