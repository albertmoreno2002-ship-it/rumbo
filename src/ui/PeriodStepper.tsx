import { periodLabel, shiftPeriod, weekRangeLabel, type Horizon } from '../lib/dates';
import { Icon } from './Icons';
import s from './stepper.module.css';

export function PeriodStepper({ horizon, period, onChange, big }: { horizon: Horizon; period: string; onChange: (p: string) => void; big?: boolean }) {
  return (
    <div className={`${s.wrap} ${big ? s.big : ''}`}>
      <button type="button" className={s.btn} aria-label="Anterior" onClick={() => onChange(shiftPeriod(horizon, period, -1))}>
        <Icon name="left" size={20} />
      </button>
      <div className={s.label} aria-live="polite">
        <span className={s.main}>{periodLabel(horizon, period)}</span>
        {horizon === 'week' && <span className={s.sub}>{weekRangeLabel(period)}</span>}
      </div>
      <button type="button" className={s.btn} aria-label="Siguiente" onClick={() => onChange(shiftPeriod(horizon, period, 1))}>
        <Icon name="right" size={20} />
      </button>
    </div>
  );
}
