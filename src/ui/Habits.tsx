import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useGoals, useHabitLogs, useHabits, useToday } from '../db/hooks';
import { weekDays, weekKey, type WeekKey } from '../lib/dates';
import { GOAL_NOUN } from '../lib/periods';
import { habitStreaks } from '../lib/stats';
import { bumpWeeklyHabit, toggleDailyHabit } from '../db/repo';
import type { Habit } from '../lib/types';
import { Card } from './kit';
import { Icon } from './Icons';
import { useCelebrate } from './Celebrate';
import s from './habits.module.css';

function Streak({ n, unit }: { n: number; unit: string }) {
  if (n <= 0) return null;
  return (
    <span className={s.streak} aria-label={`Racha de ${n} ${unit}`}>
      <Icon name="flame" size={16} strokeWidth={2.4} /> {n}
    </span>
  );
}

/** Hábitos diarios: cada uno es un botón grande de un solo toque. Los del mismo grupo (p. ej. «Casa») van juntos. */
export function DailyHabits() {
  const habits = useHabits().filter((h) => h.kind === 'daily');
  const logs = useHabitLogs();
  const today = useToday();
  const celebrate = useCelebrate();
  const streaks = useMemo(() => habitStreaks(habits, logs, today), [habits, logs, today]);
  const done = useMemo(() => new Set(logs.filter((l) => l.done).map((l) => l.id)), [logs]);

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
                <h3 className={s.name}>{item.group}</h3>
                <span className={s.groupCount} aria-label={`${n} de ${item.habits.length} hechas hoy`}>{n}/{item.habits.length}</span>
              </div>
              <div className={s.zones}>
                {item.habits.map((h) => {
                  const on = done.has(`${h.id}:${today}`);
                  return (
                    <motion.button key={h.id} type="button" whileTap={{ scale: 0.94 }} className={`${s.zone} ${on ? s.zoneOn : ''}`} aria-pressed={on} onClick={() => void toggle(h)} aria-label={`${on ? 'Desmarcar' : 'Marcar como hecho'}: ${h.name}`}>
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
        const on = done.has(`${h.id}:${today}`);
        return (
          <motion.button key={h.id} type="button" whileTap={{ scale: 0.97 }} className={`${s.habitBtn} ${on ? s.habitOn : ''}`} aria-pressed={on} onClick={() => void toggle(h)} aria-label={`${on ? 'Desmarcar' : 'Marcar como hecho'}: ${h.name}`}>
            <span className={s.habitIco}><Icon name={on ? 'check' : h.icon} size={26} strokeWidth={on ? 3.2 : 2} /></span>
            <span className={s.habitName}>{h.name}</span>
            <span className={s.habitSide}><Streak n={streaks.get(h.id)?.current ?? 0} unit="días" /><span className={s.pts}>+{h.points}</span></span>
          </motion.button>
        );
      })}
      {habits.length === 0 && <p className="muted">Aún no hay hábitos diarios. Puedes crear uno en Más → Hábitos y rachas.</p>}
    </div>
  );
}

/** Metas semanales: se cuentan las veces; los puntos llegan al alcanzar el objetivo. */
export function WeeklyGoals({ week }: { week?: WeekKey }) {
  const habits = useHabits().filter((h) => h.kind === 'weekly');
  const logs = useHabitLogs();
  const goals = useGoals();
  const today = useToday();
  const celebrate = useCelebrate();
  const current = weekKey(today);
  const wk = week ?? current;
  const future = wk > current;
  // Las semanas pasadas se anotan en su último día; así los puntos caen dentro de esa semana.
  const day = wk === current ? today : weekDays(wk)[6];
  const streaks = useMemo(() => habitStreaks(habits, logs, today), [habits, logs, today]);
  const counts = useMemo(() => new Map(logs.filter((l) => l.period === wk).map((l) => [l.habitId, l.count])), [logs, wk]);
  const byId = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);

  async function bump(h: Habit, d: 1 | -1) {
    const r = await bumpWeeklyHabit(h.id, d, day);
    if (r.reached) celebrate({ points: r.points, label: 'Meta semanal' });
  }

  if (habits.length === 0) return null;
  return (
    <div className={s.list}>
      {habits.map((h) => {
        const c = counts.get(h.id) ?? 0;
        const reached = c >= h.target;
        const st = streaks.get(h.id);
        const parent = h.goalId ? byId.get(h.goalId) : undefined;
        return (
          <Card key={h.id} tight className={`${s.row} ${reached ? s.rowDone : ''}`}>
            <div className={`${s.ico} ${reached ? s.bigOn : ''}`}><Icon name={reached ? 'check' : h.icon} size={24} strokeWidth={reached ? 3 : 2} /></div>
            <div className={s.info}>
              <h3 className={s.name}>{h.name}</h3>
              <div className={s.pips} role="img" aria-label={`${c} de ${h.target} esta semana`}>
                {Array.from({ length: Math.max(h.target, c) }, (_, i) => (
                  <motion.span key={i} className={`${s.pip} ${i < c ? s.pipOn : ''}`} animate={{ scale: i < c ? [1, 1.35, 1] : 1 }} transition={{ duration: 0.3 }} />
                ))}
                <span className={s.count}>{c} de {h.target}</span>
              </div>
              {parent && <Link to={`/meta/${parent.id}`} className={s.parentLink}>↳ {GOAL_NOUN[parent.horizon].one[0].toUpperCase() + GOAL_NOUN[parent.horizon].one.slice(1)}: <strong>{parent.title}</strong></Link>}
            </div>
            <div className={s.side}>
              <Streak n={st?.current ?? 0} unit="semanas" />
              <span className={s.pts}>+{h.points}</span>
              <div className={s.stepper}>
                <button type="button" onClick={() => void bump(h, -1)} disabled={c === 0 || future} aria-label={`Quitar una vez: ${h.name}`}>−</button>
                <button type="button" onClick={() => void bump(h, 1)} disabled={future} aria-label={`Sumar una vez: ${h.name}`}>+</button>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
