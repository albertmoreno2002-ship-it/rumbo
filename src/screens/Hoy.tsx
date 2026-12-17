import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDayPlan, useGoalTree, useHabitLogs, useHabits, useNow, useReminders, useReviews, useSetting, useToday } from '../db/hooks';
import { longDayLabel, isSunday, weekKey } from '../lib/dates';
import { DEFAULT_CLOSE_TIME, afterCloseTime, greeting } from '../lib/plan';
import { weekSummary } from '../lib/weekSummary';
import { PriorityList, WhyCard } from '../ui/Focus';
import { PriorityEditor } from '../ui/PriorityEditor';
import { defaultReviewPeriod } from './Repaso';
import { DailyHabits } from '../ui/Habits';
import { ReminderList, bucketReminders } from '../ui/Reminders';
import { AddReminder } from '../ui/AddReminder';
import { Button } from '../ui/kit';
import { Icon } from '../ui/Icons';
import { Sun } from '../ui/Art';
import s from './hoy.module.css';

/** Hoy: el plan del día, en el orden en que se usa. */
export function Hoy() {
  const today = useToday();
  const now = useNow();
  const reminders = useReminders();
  const [add, setAdd] = useState(false);
  const [prios, setPrios] = useState(false);
  const plan = useDayPlan(today);
  const reviews = useReviews();
  const closeTime = useSetting('closeTime', DEFAULT_CLOSE_TIME);
  const weekReviewed = reviews.some((r) => r.id === `week:${weekKey(today)}`);
  const monthReviewed = reviews.some((r) => r.id === `month:${defaultReviewPeriod('month', today)}`);
  const showCierre = afterCloseTime(now, closeTime) && !plan?.closedAt;
  const { overdue, today: todays } = useMemo(() => bucketReminders(reminders, now), [reminders, now]);
  const hasPrios = (plan?.priorities.length ?? 0) > 0;
  const { goals, tree } = useGoalTree();
  const habits = useHabits();
  const logs = useHabitLogs();
  const week = useMemo(() => weekSummary(weekKey(today), { goals, tree, habits, logs, reminders }), [today, goals, tree, habits, logs, reminders]);

  return (
    <div className={s.page}>
      <header className={s.top}>
        <div>
          <h1 className={s.hello}>{greeting(now)}</h1>
          <p className={s.date}>{longDayLabel(today)}</p>
        </div>
        <Sun size={88} className={s.sun} />
      </header>

      {showCierre && <Link to="/cierre" className={`${s.cta} ${s.night}`}>Ya pasan de las {closeTime}: <strong>Cierre de la noche →</strong></Link>}
      {isSunday(today) && !weekReviewed && <Link to="/repaso/semana" className={s.cta}>Es domingo: <strong>Repaso semanal →</strong></Link>}
      {today.endsWith('-01') && !monthReviewed && <Link to="/repaso/mes" className={s.cta}>Empieza el mes: <strong>Repaso mensual →</strong></Link>}

      <section className={s.section} aria-labelledby="h-prios">
        <div className={s.head}>
          <h2 id="h-prios">Tus 3 prioridades de hoy</h2>
          {hasPrios && <button type="button" className={s.textBtn} onClick={() => setPrios(true)}>Cambiar</button>}
        </div>
        {hasPrios ? <PriorityList plan={plan} day={today} /> : (
          <Button variant="accent" block onClick={() => setPrios(true)}><Icon name="flag" size={18} /> Elegir prioridades</Button>
        )}
      </section>

      <section className={s.section} aria-labelledby="h-rec">
        <h2 id="h-rec">Recordatorios de hoy</h2>
        {overdue.length > 0 && (
          <>
            <p className={s.alert}><Icon name="bell" size={16} /> {overdue.length === 1 ? '1 pendiente de antes' : `${overdue.length} pendientes de antes`}: ciérralos con Hecho, Reprogramar o No hecho.</p>
            <ReminderList reminders={overdue} />
          </>
        )}
        <ReminderList reminders={todays} empty={overdue.length ? 'Nada más para hoy.' : 'Nada pendiente para hoy.'} />
        <Button block onClick={() => setAdd(true)}><Icon name="plus" size={18} strokeWidth={3} /> Nuevo recordatorio</Button>
      </section>

      <Link to="/semana" className={s.weekLine}>
        <strong>Esta semana:</strong> {week.total > 0 ? `${week.done} de ${week.total} metas cumplidas` : 'aún sin metas semanales'} <span aria-hidden="true">→</span>
      </Link>

      <section className={s.section} aria-labelledby="h-hab">
        <h2 id="h-hab">Hábitos de hoy</h2>
        <DailyHabits />
      </section>

      <section className={s.section} aria-labelledby="h-main">
        <h2 id="h-main">Meta principal</h2>
        <WhyCard plan={plan} day={today} kicker={false} />
      </section>

      <nav className={s.links} aria-label="Rutinas del día">
        <Link to="/arranque" className={s.link}>Arranque de la mañana</Link>
        <Link to="/cierre" className={s.link}>Cierre de la noche</Link>
      </nav>

      <AddReminder open={add} onClose={() => setAdd(false)} />
      <PriorityEditor day={today} open={prios} onClose={() => setPrios(false)} />
    </div>
  );
}
