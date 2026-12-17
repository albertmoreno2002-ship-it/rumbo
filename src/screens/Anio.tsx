import { Link, useSearchParams } from 'react-router-dom';
import { useToday } from '../db/hooks';
import { BoardPicture, BoardTools } from '../ui/BoardImage';
import { isAnnualReviewTime } from '../lib/yearReview';
import { GoalsPanel, summaryText, useGoalList } from '../ui/GoalsPanel';
import { PeriodStepper } from '../ui/PeriodStepper';
import { Mountains } from '../ui/Art';
import { defaultPeriod } from '../lib/periods';
import s from './pagehead.module.css';

/** Año: el tablero principal con las metas anuales. */
export function Anio() {
  const [params, setParams] = useSearchParams();
  const period = /^\d{4}$/.test(params.get('p') ?? '') ? params.get('p')! : defaultPeriod('year');
  const { list, overall, done } = useGoalList('year', period);
  const today = useToday();
  return (
    <div className={s.page}>
      <BoardPicture year={period} />
      <section className={s.hero}>
        <div className={s.heroText}>
          <p className={s.kicker}>Tu rumbo</p>
          {list.length > 0 && <p className={s.sub}>{summaryText(list.length, done, overall)}</p>}
        </div>
        <div className={s.art} aria-hidden="true"><Mountains size={110} /></div>
      </section>
      {isAnnualReviewTime(today) && <Link to={`/repaso/anio?p=${period}`} className={s.cta}>Es momento de cerrar el año: <strong>Repaso anual →</strong></Link>}
      <BoardTools year={period} />
      <PeriodStepper horizon="year" period={period} onChange={(p) => setParams({ p }, { replace: true })} format={(p) => `Tablero ${p}`} heading big />
      <GoalsPanel horizon="year" period={period} empty="Aún no hay metas para este año. Empieza por una que te importe de verdad." />
    </div>
  );
}
