import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDayPlan, useHabitLogs, useHabits, useNow, useReminders, useReviews, useSetting, useToday } from '../db/hooks';
import { longDayLabel, isSunday, weekKey } from '../lib/dates';
import { DEFAULT_CLOSE_TIME, afterCloseTime, greeting } from '../lib/plan';
import { habitStreaks } from '../lib/stats';
import { PriorityList, WhyCard } from '../ui/Focus';
import { defaultReviewPeriod } from './Repaso';
import { DailyHabits, WeeklyGoals } from '../ui/Habits';
import { ReminderList, bucketReminders } from '../ui/Reminders';
import { AddReminder } from '../ui/AddReminder';
import { Button } from '../ui/kit';
import { Icon } from '../ui/Icons';
import { Sun } from '../ui/Art';
import s from './hoy.module.css';

export function Hoy() {
  const today = useToday();
  const now = useNow();
  const reminders = useReminders();
  const [add, setAdd] = useState(false);
  const plan = useDayPlan(today);
  const habits = useHabits();
  const logs = useHabitLogs();
  const reviews = useReviews();
  const closeTime = useSetting('closeTime', DEFAULT_CLOSE_TIME);
  const streak = useMemo(() => Math.max(0, ...[...habitStreaks(habits.filter((h) => h.kind === 'daily'), logs, today).values()].map((x) => x.current)), [habits, logs, today]);
  const weekReviewed = reviews.some((r) => r.id === `week:${weekKey(today)}`);
  const monthPeriod = defaultReviewPeriod('month', today);
  const monthReviewed = reviews.some((r) => r.id === `month:${monthPeriod}`);
  const showCierre = afterCloseTime(now, closeTime) && !plan?.closedAt;
  const { overdue, today: todays, upcoming } = useMemo(() => bucketReminders(reminders, now), [reminders, now]);

  return (
    <div className={s.page}>
      <header className={s.top}>
        <div>
          <p className={s.kicker}>{greeting(now)} · Today's focus</p>
          <h1 className={s.date}>{longDayLabel(today)}</h1>
        </div>
        <Sun size={96} className={s.sun} />
      </header>

      <WhyCard plan={plan} day={today} />

      {(plan?.priorities.length ?? 0) > 0 ? (
        <section className={s.section}>
          <h2>Tus 3 prioridades</h2>
          <PriorityList plan={plan} day={today} />
        </section>
      ) : (
        <Link to="/arranque" className={s.cta}>Aún no tienes prioridades para hoy · <strong>Hacer el arranque →</strong></Link>
      )}

      <div className={s.streakRow}>
        <span className={s.streak}><Icon name="flame" size={18} /> Racha: <strong>{streak}</strong> día{streak === 1 ? '' : 's'}</span>
        <Link to="/arranque" className={s.link}>Arranque</Link>
        <Link to="/cierre" className={s.link}>Cierre</Link>
      </div>

      {showCierre && (
        <Link to="/cierre" className={`${s.cta} ${s.night}`}>Son más de las {closeTime}: <strong>Cierre de la noche →</strong></Link>
      )}
      {isSunday(today) && !weekReviewed && <Link to="/repaso/semana" className={s.cta}>Es domingo: <strong>Repaso semanal →</strong></Link>}
      {today.endsWith('-01') && !monthReviewed && <Link to="/repaso/mes" className={s.cta}>Empieza el mes: <strong>Repaso mensual →</strong></Link>}

      {overdue.length > 0 && (
        <section className={s.section} id="vencidos">
          <h2 className={s.alert}>Vencidos <span className={s.badge}>{overdue.length}</span></h2>
          <p className="muted">No se descartan: complétalos, cámbialos de hora o anota por qué no.</p>
          <ReminderList reminders={overdue} />
        </section>
      )}

      <section className={s.section}>
        <h2>Pendientes de hoy</h2>
        <ReminderList reminders={todays} empty={overdue.length ? 'Nada más para hoy.' : 'Nada pendiente para hoy. Buen momento para planear.'} />
        <Button block onClick={() => setAdd(true)}><Icon name="plus" size={18} strokeWidth={3} /> Nuevo recordatorio</Button>
      </section>

      <section className={s.section}>
        <h2>Hábitos de hoy</h2>
        <DailyHabits />
      </section>

      <section className={s.section}>
        <h2>Metas de la semana</h2>
        <WeeklyGoals />
      </section>

      {upcoming.length > 0 && (
        <section className={s.section}>
          <h2>Próximos</h2>
          <ReminderList reminders={upcoming.slice(0, 5)} />
        </section>
      )}

      <AddReminder open={add} onClose={() => setAdd(false)} />
    </div>
  );
}
