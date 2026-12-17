import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import type { Goal } from '../lib/types';
import type { GoalTree } from '../lib/progress';
import { derivedStatus, goalProgress, hasParts } from '../lib/progress';
import { periodLabel } from '../lib/dates';
import { setGoalDone } from '../db/repo';
import { Card, CategoryChip, Chip, ProgressBar } from './kit';
import { Icon } from './Icons';
import { ArtBadge } from './ArtBadge';
import { artFor } from '../lib/artFor';
import { effectivePriority, PRIORITY_META } from '../lib/priority';
import { useCelebrate } from './Celebrate';
import s from './goalcard.module.css';

const STATUS_LABEL = { pending: 'Pendiente', doing: 'En curso', done: 'Done', rescheduled: 'Reprogramada' } as const;

export function GoalCard({ goal, tree, parent, showPeriod, byId }: { goal: Goal; tree: GoalTree; parent?: Goal; showPeriod?: boolean; byId: Map<string, Goal> }) {
  const celebrate = useCelebrate();
  const progress = goalProgress(goal, tree);
  const status = derivedStatus(goal, tree);
  const parts = hasParts(goal, tree);
  const kids = tree.get(goal.id)?.length ?? 0;
  const done = status === 'done';
  const imp = effectivePriority(goal, byId);
  const art = artFor(goal.title, goal.category);

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    await setGoalDone(goal.id, !done);
    if (!done) celebrate({ points: goal.points, label: 'Done' });
  }

  return (
    <motion.div layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }}>
      <Card imp={imp} className={`${s.card} ${done ? s.done : ''}`}>
        {!parts ? (
          <button type="button" className={`${s.check} ${done ? s.checked : ''}`} onClick={toggle} aria-label={done ? `Marcar «${goal.title}» como pendiente` : `Marcar «${goal.title}» como hecha`} aria-pressed={done}>
            {done && <Icon name="check" size={18} strokeWidth={3} />}
          </button>
        ) : (
          <span className={s.pct} aria-hidden="true">{Math.round(progress)}%</span>
        )}
        <Link to={`/meta/${goal.id}`} className={s.body}>
          <div className={s.top}>
            <h3 className={s.title}>{goal.title}</h3>
            <ArtBadge art={art} imp={imp} size={60} />
          </div>
          {goal.why && <p className={s.why}>{goal.why}</p>}
          <div className={s.chips}>
            <CategoryChip category={goal.category} />
            {showPeriod && <Chip>{periodLabel(goal.horizon, goal.period)}</Chip>}
            {status === 'rescheduled' && <Chip color="#ffd96b">{STATUS_LABEL.rescheduled}</Chip>}
            {kids > 0 && <Chip>{kids} hija{kids > 1 ? 's' : ''}</Chip>}
            {parent && <Chip title="Meta madre">↳ {parent.title}</Chip>}
          </div>
          <div className={s.bar}>
            <ProgressBar value={progress} label={`Progreso de ${goal.title} (importancia ${PRIORITY_META[imp].label.toLowerCase()})`} />
            <span className={s.num}>{Math.round(progress)}%</span>
          </div>
        </Link>
      </Card>
    </motion.div>
  );
}
