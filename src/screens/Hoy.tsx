import { useToday } from '../db/hooks';
import { longDayLabel } from '../lib/dates';
import { DailyHabits, WeeklyGoals } from '../ui/Habits';
import { Sun } from '../ui/Art';
import s from './hoy.module.css';

export function Hoy() {
  const today = useToday();
  return (
    <div className={s.page}>
      <header className={s.top}>
        <div>
          <p className={s.kicker}>Today's focus</p>
          <h1 className={s.date}>{longDayLabel(today)}</h1>
        </div>
        <Sun size={96} className={s.sun} />
      </header>

      <section className={s.section}>
        <h2>Hábitos de hoy</h2>
        <DailyHabits />
      </section>

      <section className={s.section}>
        <h2>Metas de la semana</h2>
        <WeeklyGoals />
      </section>
    </div>
  );
}
