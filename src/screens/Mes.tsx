import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useReminders, useToday } from '../db/hooks';
import { GoalsPanel, summaryText, useGoalList } from '../ui/GoalsPanel';
import { PeriodStepper } from '../ui/PeriodStepper';
import { DayReminders, MonthCalendar } from '../ui/Calendar';
import { Card } from '../ui/kit';
import { Sprout } from '../ui/Art';
import { defaultPeriod } from '../lib/periods';
import { remindersByDay } from '../lib/calendar';
import { longDayLabel, type DayKey } from '../lib/dates';
import { periodKicker } from '../lib/periods';
import s from './pagehead.module.css';

/** Mes: solo las metas mensuales del mes elegido; cada una enlaza a su meta madre. */
export function Mes() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('p') ?? '';
  const period = /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) ? raw : defaultPeriod('month');
  const today = useToday();
  const reminders = useReminders();
  const [picked, setPicked] = useState<DayKey | null>(null);
  const { list, overall, done } = useGoalList('month', period);
  const byDay = useMemo(() => remindersByDay(reminders), [reminders]);
  const selected = picked && picked.startsWith(period) ? picked : null;

  return (
    <div className={s.page}>
      <section className={s.hero}>
        <div className={s.heroText}>
          <p className={s.kicker}>{periodKicker('month', period, today)}</p>
          {list.length > 0 && <p className={s.sub}>{summaryText(list.length, done, overall)}</p>}
        </div>
        <div className={s.art} aria-hidden="true"><Sprout size={96} /></div>
      </section>

      <PeriodStepper horizon="month" period={period} onChange={(p) => { setPicked(null); setParams({ p }, { replace: true }); }} heading big />

      <GoalsPanel horizon="month" period={period} withParent empty="Aún no hay metas en este periodo. Elige una meta anual y pregúntate: ¿qué paso toca este mes?" />

      <section className={s.section}>
        <h2>Calendario</h2>
        <Card className={s.cal}>
          <MonthCalendar month={period} byDay={byDay} today={today} selected={selected} onSelect={(d) => setPicked(d === selected ? null : d)} />
          {selected && <div style={{ marginTop: 12 }}><DayReminders day={selected} items={byDay.get(selected) ?? []} titleFor={longDayLabel} /></div>}
        </Card>
      </section>
    </div>
  );
}
