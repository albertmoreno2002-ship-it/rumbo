import { periodLabel, shiftPeriod, weekRangeLabel, type Horizon } from '../lib/dates';
import { Icon } from './Icons';
import s from './stepper.module.css';

/** Que «14–20 dic» no se parta en dos líneas por el guion. */
const noBreak = (s: string) => s.replace(/(\d)–(\d)/g, '$1\u2060–\u2060$2');

export function PeriodStepper({ horizon, period, onChange, big, format, heading }: { horizon: Horizon; period: string; onChange: (p: string) => void; big?: boolean; format?: (period: string) => string; heading?: boolean }) {
  return (
    <div className={`${s.wrap} ${big ? s.big : ''}`}>
      <button type="button" className={s.btn} aria-label="Periodo anterior" onClick={() => onChange(shiftPeriod(horizon, period, -1))}>
        <Icon name="left" size={20} />
      </button>
      <div className={s.label} aria-live="polite">
        {heading
          ? <h1 className={s.main}>{format ? noBreak(format(period)) : periodLabel(horizon, period)}</h1>
          : <span className={s.main}>{format ? noBreak(format(period)) : periodLabel(horizon, period)}</span>}
        {horizon === 'week' && !format && <span className={s.sub}>{weekRangeLabel(period)}</span>}
      </div>
      <button type="button" className={s.btn} aria-label="Periodo siguiente" onClick={() => onChange(shiftPeriod(horizon, period, 1))}>
        <Icon name="right" size={20} />
      </button>
    </div>
  );
}
