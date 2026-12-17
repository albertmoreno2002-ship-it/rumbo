import { Link } from 'react-router-dom';
import { useGoals, useSetting } from '../db/hooks';
import { pickMainGoal } from '../lib/plan';
import type { DayPlan } from '../lib/types';
import type { DayKey } from '../lib/dates';
import { Card } from './kit';
import { Icon } from './Icons';
import { ArtBadge } from './ArtBadge';
import { artFor } from '../lib/artFor';
import { effectivePriority } from '../lib/priority';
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
