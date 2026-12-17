import { useMemo, useState } from 'react';
import { useReminders, useNow, useToday } from '../db/hooks';
import { longDayLabel } from '../lib/dates';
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
  const { overdue, today: todays, upcoming } = useMemo(() => bucketReminders(reminders, now), [reminders, now]);

  return (
    <div className={s.page}>
      <header className={s.top}>
        <div>
          <p className={s.kicker}>Today's focus</p>
          <h1 className={s.date}>{longDayLabel(today)}</h1>
        </div>
        <Sun size={96} className={s.sun} />
      </header>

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
