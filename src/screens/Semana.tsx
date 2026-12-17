import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useGoalTree, useHabitLogs, useHabits, useReminders, useToday } from '../db/hooks';
import { GoalsPanel } from '../ui/GoalsPanel';
import { PeriodStepper } from '../ui/PeriodStepper';
import { DayReminders, WeekStrip } from '../ui/Calendar';
import { WeeklyGoals } from '../ui/Habits';
import { HabitForm } from '../ui/HabitForm';
import { GoalForm } from '../ui/GoalForm';
import { Button, Card, Sheet } from '../ui/kit';
import { Icon } from '../ui/Icons';
import { Sprout } from '../ui/Art';
import { defaultPeriod, periodKicker } from '../lib/periods';
import { weekSummary, weekSummaryText } from '../lib/weekSummary';
import { remindersByDay, upcomingDays } from '../lib/calendar';
import { addDays, longDayLabel, parseWeekKey, weekDays, weekKey, type DayKey } from '../lib/dates';
import s from './pagehead.module.css';

/** Semana: el calendario de 7 días, las metas semanales y lo que viene. */
export function Semana() {
  const [params, setParams] = useSearchParams();
  let period = params.get('p') ?? '';
  try { parseWeekKey(period); } catch { period = defaultPeriod('week'); }
  const today = useToday();
  const reminders = useReminders();
  const allHabits = useHabits();
  const habits = allHabits.filter((h) => h.kind === 'weekly');
  const logs = useHabitLogs();
  const { goals, tree } = useGoalTree();
  const [picked, setPicked] = useState<DayKey | null>(null);
  const [chooser, setChooser] = useState(false);
  const [goalForm, setGoalForm] = useState(false);
  const [habitForm, setHabitForm] = useState(false);

  const days = weekDays(period);
  const byDay = useMemo(() => remindersByDay(reminders), [reminders]);
  const selected = picked && days.includes(picked) ? picked : days.includes(today) ? today : days[0];
  const next = useMemo(() => upcomingDays(reminders, today, addDays, 7), [reminders, today]);
  const isCurrent = period === weekKey(today);
  const summary = useMemo(() => weekSummary(period, { goals, tree, habits: allHabits, logs, reminders }), [period, goals, tree, allHabits, logs, reminders]);

  return (
    <div className={s.page}>
      <section className={s.hero}>
        <div className={s.heroText}>
          <p className={s.kicker}>{periodKicker('week', period, today)}</p>
          <p className={s.sub}>{weekSummaryText(summary, isCurrent)}</p>
        </div>
        <div className={s.art} aria-hidden="true"><Sprout size={84} /></div>
      </section>

      <PeriodStepper horizon="week" period={period} onChange={(p) => { setPicked(null); setParams({ p }, { replace: true }); }} heading big />

      <section className={s.section} aria-labelledby="h-cal">
        <h2 id="h-cal">Calendario</h2>
        <Card className={s.cal}>
          <WeekStrip week={period} byDay={byDay} today={today} selected={selected} onSelect={setPicked} />
          <div style={{ marginTop: 12 }}><DayReminders day={selected} items={byDay.get(selected) ?? []} titleFor={longDayLabel} /></div>
        </Card>
      </section>

      <section className={s.section} aria-labelledby="h-metas">
        <h2 id="h-metas">Metas semanales</h2>
        <WeeklyGoals week={period} />
        <GoalsPanel horizon="week" period={period} withParent empty={habits.length ? null : undefined} onNew={() => setChooser(true)} />
      </section>

      <section className={s.section} aria-labelledby="h-prox">
        <h2 id="h-prox">Próximos días</h2>
        {next.length === 0 && <p className="muted">No hay nada programado en los próximos 7 días.</p>}
        {next.map(({ day, items }) => <DayReminders key={day} day={day} items={items} titleFor={longDayLabel} />)}
      </section>

      <Sheet open={chooser} onClose={() => setChooser(false)} title="Nueva meta semanal">
        <p className="muted" style={{ marginBottom: 12 }}>¿Qué tipo de meta es?</p>
        <div style={{ display: 'grid', gap: 10 }}>
          <Button block onClick={() => { setChooser(false); setGoalForm(true); }}><Icon name="flag" size={18} /> Una tarea de esta semana</Button>
          <Button block onClick={() => { setChooser(false); setHabitForm(true); }}><Icon name="flame" size={18} /> Algo que repito (p. ej. 3 veces por semana)</Button>
        </div>
      </Sheet>
      <GoalForm open={goalForm} onClose={() => setGoalForm(false)} goals={goals} defaults={{ horizon: 'week', period }} />
      <HabitForm open={habitForm} onClose={() => setHabitForm(false)} kind="weekly" />
    </div>
  );
}
