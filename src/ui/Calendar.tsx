import { longDayLabel, monthDays, weekDays, weekdayIndex, type DayKey, type MonthKey, type WeekKey } from '../lib/dates';
import { hhmm } from '../lib/format';
import type { Reminder } from '../lib/types';
import s from './calendar.module.css';

const LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const DOW_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

function dayLabel(d: DayKey, n: number) {
  return `${longDayLabel(d)}${n ? `, ${n} recordatorio${n === 1 ? '' : 's'}` : ', sin recordatorios'}`;
}

function Header() {
  return (
    <div className={s.head} aria-hidden="true">
      {LETTERS.map((l, i) => <span key={l} className={s.dow} title={DOW_NAMES[i]}>{l}</span>)}
    </div>
  );
}

/** Calendario del mes: un punto marca los días con recordatorios. Tocar un día lo selecciona. */
export function MonthCalendar({ month, byDay, today, selected, onSelect }: { month: MonthKey; byDay: Map<DayKey, Reminder[]>; today: DayKey; selected: DayKey | null; onSelect: (d: DayKey) => void }) {
  const days = monthDays(month);
  const lead = weekdayIndex(days[0]);
  return (
    <div className={s.wrap} role="group" aria-label="Calendario del mes">
      <Header />
      <div className={s.grid}>
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} className={`${s.cell} ${s.out}`} aria-hidden="true" />)}
        {days.map((d) => {
          const n = byDay.get(d)?.length ?? 0;
          return (
            <button key={d} type="button" className={`${s.cell} ${d === today ? s.today : ''} ${d === selected ? s.sel : ''}`} aria-pressed={d === selected} aria-label={dayLabel(d, n)} onClick={() => onSelect(d)}>
              <span>{Number(d.slice(8))}</span>
              <span className={s.dots} aria-hidden="true">{n > 0 && <span className={s.dot} />}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Los 7 días de la semana (lunes a domingo) con el número de recordatorios de cada uno. */
export function WeekStrip({ week, byDay, today, selected, onSelect }: { week: WeekKey; byDay: Map<DayKey, Reminder[]>; today: DayKey; selected: DayKey; onSelect: (d: DayKey) => void }) {
  return (
    <div className={s.wrap} role="group" aria-label="Días de la semana">
      <Header />
      <div className={s.grid}>
        {weekDays(week).map((d) => {
          const n = byDay.get(d)?.length ?? 0;
          return (
            <button key={d} type="button" className={`${s.cell} ${s.big} ${d === today ? s.today : ''} ${d === selected ? s.sel : ''}`} aria-pressed={d === selected} aria-label={dayLabel(d, n)} onClick={() => onSelect(d)}>
              <span className={s.num}>{Number(d.slice(8))}</span>
              <span className={s.cnt} aria-hidden="true">{n > 0 ? `${n} ${n === 1 ? 'aviso' : 'avisos'}` : '·'}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const STATUS = { open: null, done: 'Hecho', notdone: 'No hecho' } as const;
const STATE_CLASS = { open: '', done: s.done, notdone: s.notdone } as const;

/** Lista sencilla (solo lectura) de lo que hay en un día. */
export function DayReminders({ day, items, titleFor }: { day: DayKey; items: Reminder[]; titleFor?: (d: DayKey) => string }) {
  return (
    <section className={s.dayList} aria-live="polite">
      <h3 className={s.dayTitle}>{titleFor ? titleFor(day) : longDayLabel(day)}</h3>
      {items.length === 0 && <p className="muted">Nada programado este día.</p>}
      {items.map((r) => (
        <div key={r.id} className={`${s.row} ${STATE_CLASS[r.status]}`} data-status={r.status}>
          <strong>{hhmm(r.dueAt)}</strong>
          <span className={s.t}>{r.title}</span>
          {STATUS[r.status] && <span className={`${s.tag} ${r.status === 'done' ? s.tagDone : s.tagNot}`}>{r.status === 'done' ? '✓ ' : '× '}{STATUS[r.status]}</span>}
        </div>
      ))}
    </section>
  );
}
