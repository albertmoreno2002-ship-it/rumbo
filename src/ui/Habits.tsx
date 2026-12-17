import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useHabitLogs, useHabits, useToday } from '../db/hooks';
import { addDays, weekDays, weekKey, weekdayIndex } from '../lib/dates';
import { habitStreaks } from '../lib/stats';
import { bumpWeeklyHabit, toggleDailyHabit } from '../db/repo';
import type { Habit } from '../lib/types';
import { Card } from './kit';
import { Icon } from './Icons';
import { useCelebrate } from './Celebrate';
import s from './habits.module.css';

const LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

function StreakBadge({ n, unit }: { n: number; unit: string }) {
  return (
    <span className={`${s.streak} ${n > 0 ? s.hot : ''}`} title={`Racha actual: ${n} ${unit}`}>
      <Icon name="flame" size={16} strokeWidth={2.4} /> {n}
    </span>
  );
}

/** Hábitos diarios: un toque por día, racha y la semana a la vista (lo no hecho también se ve). */
export function DailyHabits() {
  const habits = useHabits().filter((h) => h.kind === 'daily');
  const logs = useHabitLogs();
  const today = useToday();
  const celebrate = useCelebrate();
  const streaks = useMemo(() => habitStreaks(habits, logs, today), [habits, logs, today]);
  const done = useMemo(() => new Set(logs.filter((l) => l.done).map((l) => l.id)), [logs]);
  const week = weekDays(weekKey(today));

  async function toggle(h: Habit) {
    const pts = await toggleDailyHabit(h.id, today);
    if (pts > 0) celebrate({ points: pts, label: h.name.split(' (')[0] });
  }

  // Los hábitos con grupo se juntan en una sola tarjeta, en el sitio del primero.
  const items: Array<Habit | { group: string; habits: Habit[] }> = [];
  for (const h of habits) {
    if (!h.group) { items.push(h); continue; }
    const g = items.find((i): i is { group: string; habits: Habit[] } => 'group' in i && i.group === h.group && 'habits' in i);
    if (g) g.habits.push(h); else items.push({ group: h.group, habits: [h] });
  }

  return (
    <div className={s.list}>
      {items.map((item) => {
        if ('habits' in item) {
          const n = item.habits.filter((h) => done.has(`${h.id}:${today}`)).length;
          return (
            <Card key={`g:${item.group}`} tight className={s.group}>
              <div className={s.groupHead}>
                <div className={s.groupIco}><Icon name="home" size={22} /></div>
                <div className={s.name}>{item.group}</div>
                <span className={s.groupCount} aria-label={`${n} de ${item.habits.length} hechas hoy`}>{n}/{item.habits.length}</span>
              </div>
              <div className={s.zones}>
                {item.habits.map((h) => {
                  const on = done.has(`${h.id}:${today}`);
                  return (
                    <motion.button key={h.id} type="button" whileTap={{ scale: 0.94 }} className={`${s.zone} ${on ? s.zoneOn : ''}`} aria-pressed={on} onClick={() => void toggle(h)} aria-label={`${on ? 'Desmarcar' : 'Completar'} ${h.name} de hoy`}>
                      <Icon name={on ? 'check' : h.icon} size={22} strokeWidth={on ? 3.2 : 2} />
                      <span>{h.name}</span>
                      <small>+{h.points}</small>
                    </motion.button>
                  );
                })}
              </div>
            </Card>
          );
        }
        const h = item;
        const isDone = done.has(`${h.id}:${today}`);
        const st = streaks.get(h.id);
        return (
          <Card key={h.id} tight className={`${s.row} ${isDone ? s.rowDone : ''}`}>
            <motion.button
              type="button"
              className={`${s.big} ${isDone ? s.bigOn : ''}`}
              onClick={() => void toggle(h)}
              whileTap={{ scale: 0.88 }}
              aria-pressed={isDone}
              aria-label={`${isDone ? 'Desmarcar' : 'Completar'} ${h.name} de hoy`}
            >
              <motion.span key={String(isDone)} initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}>
                <Icon name={isDone ? 'check' : h.icon} size={26} strokeWidth={isDone ? 3.2 : 2} />
              </motion.span>
            </motion.button>
            <div className={s.info}>
              <div className={s.name}>{h.name}</div>
              <div className={s.week} aria-label="Esta semana">
                {week.map((d, i) => {
                  const ok = done.has(`${h.id}:${d}`);
                  const future = d > today;
                  return (
                    <span key={d} className={`${s.dot} ${ok ? s.dotOk : ''} ${d === today ? s.dotToday : ''} ${!ok && !future && d < today ? s.dotMiss : ''}`} title={`${LETTERS[weekdayIndex(d)]} ${d}`}>
                      {LETTERS[i]}
                    </span>
                  );
                })}
              </div>
            </div>
            <div className={s.side}>
              <StreakBadge n={st?.current ?? 0} unit="días" />
              <span className={s.pts}>+{h.points}</span>
              <span className={s.best}>mejor {st?.best ?? 0}</span>
            </div>
          </Card>
        );
      })}
      {habits.length === 0 && <p className="muted">No hay hábitos diarios. Añade uno en «Yo».</p>}
    </div>
  );
}

/** Metas semanales: se cuentan las veces; los puntos llegan al alcanzar el objetivo. */
export function WeeklyGoals() {
  const habits = useHabits().filter((h) => h.kind === 'weekly');
  const logs = useHabitLogs();
  const today = useToday();
  const celebrate = useCelebrate();
  const wk = weekKey(today);
  const streaks = useMemo(() => habitStreaks(habits, logs, today), [habits, logs, today]);
  const counts = useMemo(() => new Map(logs.filter((l) => l.period === wk).map((l) => [l.habitId, l.count])), [logs, wk]);
  const prevWeekMissed = (h: Habit) => !logs.some((l) => l.habitId === h.id && l.period === weekKey(addDays(today, -7)) && l.done);

  async function bump(h: Habit, d: 1 | -1) {
    const r = await bumpWeeklyHabit(h.id, d, today);
    if (r.reached) celebrate({ points: r.points, label: 'Meta semanal' });
  }

  return (
    <div className={s.list}>
      {habits.map((h) => {
        const c = counts.get(h.id) ?? 0;
        const reached = c >= h.target;
        const st = streaks.get(h.id);
        return (
          <Card key={h.id} tight className={`${s.row} ${reached ? s.rowDone : ''}`}>
            <div className={`${s.ico} ${reached ? s.bigOn : ''}`}><Icon name={reached ? 'check' : h.icon} size={24} strokeWidth={reached ? 3 : 2} /></div>
            <div className={s.info}>
              <div className={s.name}>{h.name}</div>
              <div className={s.pips} aria-label={`${c} de ${h.target} esta semana`}>
                {Array.from({ length: Math.max(h.target, c) }, (_, i) => (
                  <motion.span key={i} className={`${s.pip} ${i < c ? s.pipOn : ''}`} animate={{ scale: i < c ? [1, 1.35, 1] : 1 }} transition={{ duration: 0.3 }} />
                ))}
                <span className={s.count}>{c}/{h.target}</span>
              </div>
              {!reached && prevWeekMissed(h) && st && st.best > 0 && st.current === 0 && <span className={s.hint}>La semana pasada no se cumplió: hoy es buen día para retomarla.</span>}
            </div>
            <div className={s.side}>
              <StreakBadge n={st?.current ?? 0} unit="semanas" />
              <span className={s.pts}>+{h.points}</span>
              <div className={s.stepper}>
                <button type="button" onClick={() => void bump(h, -1)} disabled={c === 0} aria-label={`Quitar una vez de ${h.name}`}>−</button>
                <button type="button" onClick={() => void bump(h, 1)} aria-label={`Sumar una vez a ${h.name}`}>+</button>
              </div>
            </div>
          </Card>
        );
      })}
      {habits.length === 0 && <p className="muted">No hay metas semanales. Añade una en «Yo».</p>}
    </div>
  );
}
