import { useSearchParams } from 'react-router-dom';
import { GoalsPanel, summaryText, useGoalList } from '../ui/GoalsPanel';
import { PeriodStepper } from '../ui/PeriodStepper';
import { Sprout } from '../ui/Art';
import { defaultPeriod } from '../lib/periods';
import { parseWeekKey } from '../lib/dates';
import s from './pagehead.module.css';

/** Semana: lo que toca esta semana. */
export function Semana() {
  const [params, setParams] = useSearchParams();
  let period = params.get('p') ?? '';
  try { parseWeekKey(period); } catch { period = defaultPeriod('week'); }
  const { list, overall, done } = useGoalList('week', period);
  return (
    <div className={s.page}>
      <section className={s.hero}>
        <div className={s.heroText}>
          <p className={s.kicker}>Esta semana</p>
          <p className={s.sub}>{summaryText(list.length, done, overall)}</p>
        </div>
        <div className={s.art} aria-hidden="true"><Sprout size={96} /></div>
      </section>
      <PeriodStepper horizon="week" period={period} onChange={(p) => setParams({ p }, { replace: true })} heading big />
      <GoalsPanel horizon="week" period={period} withParent />
    </div>
  );
}
