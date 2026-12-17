import { useMemo, useState } from 'react';
import { usePointEvents, useHabitLogs, useHabits, useRedemptions, useToday } from '../db/hooks';
import { balance } from '../lib/rewards';
import { levelFor, pointsByDay, totalPoints } from '../lib/points';
import { addDays, longDayLabel } from '../lib/dates';
import { habitStreaks } from '../lib/stats';
import { Sheet, ProgressBar } from './kit';
import { Icon } from './Icons';
import s from './points.module.css';

const KIND_ICON = { habit: 'check', weekly: 'star', goal: 'flag', reminder: 'bell' } as const;
const KIND_LABEL = { habit: 'Hábito', weekly: 'Meta semanal', goal: 'Meta', reminder: 'Recordatorio' } as const;

/** Chip siempre visible en la cabecera: puntos + nivel. Al tocarlo, el historial. */
export function PointsChip() {
  const events = usePointEvents();
  const [open, setOpen] = useState(false);
  const total = totalPoints(events);
  const lvl = levelFor(total);
  return (
    <>
      <button type="button" className={s.chip} onClick={() => setOpen(true)} aria-label={`${total} puntos, nivel ${lvl.level}. Abrir historial`}>
        <Icon name="star" size={16} strokeWidth={2.5} />
        <strong>{total}</strong>
        <span className={s.lvl}>Nivel {lvl.level}</span>
      </button>
      <PointsHistory open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function PointsSummary() {
  const events = usePointEvents();
  const redemptions = useRedemptions();
  const bal = balance(events, redemptions);
  const total = bal.total;
  const lvl = levelFor(total);
  return (
    <div className={s.summary}>
      <div className={s.big}>
        <span className="display">{total}</span>
        <span className="muted"> puntos en total</span>
      </div>
      <p className="muted">{Math.max(0, bal.available)} disponibles para recompensas</p>
      <div className={s.lvlRow}>
        <span className="display">Nivel {lvl.level}</span>
        <ProgressBar value={lvl.progress * 100} label="Avance al siguiente nivel" />
        <span className="muted">{lvl.into}/{lvl.span}</span>
      </div>
    </div>
  );
}

export function PointsHistory({ open, onClose }: { open: boolean; onClose: () => void }) {
  const events = usePointEvents();
  const redemptions = useRedemptions();
  const habits = useHabits();
  const logs = useHabitLogs();
  const today = useToday();
  const days = useMemo(() => {
    const m = new Map<string, typeof events>();
    for (const e of [...events].sort((a, b) => b.day.localeCompare(a.day) || b.updatedAt - a.updatedAt)) {
      m.set(e.day, [...(m.get(e.day) ?? []), e]);
    }
    return [...m.entries()].slice(0, 45);
  }, [events]);
  const spentByDay = useMemo(() => {
    const m = new Map<string, typeof redemptions>();
    for (const r of redemptions) m.set(r.day, [...(m.get(r.day) ?? []), r]);
    return m;
  }, [redemptions]);
  const allDays = useMemo(() => {
    const keys = new Set<string>([...days.map(([d]) => d), ...spentByDay.keys()]);
    return [...keys].sort((a, b) => b.localeCompare(a)).slice(0, 45);
  }, [days, spentByDay]);
  const earnedByDay = useMemo(() => new Map(days), [days]);
  const perDay = pointsByDay(events);
  const last14 = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const max = Math.max(10, ...last14.map((d) => perDay.get(d) ?? 0));
  const streaks = habitStreaks(habits, logs, today);
  const bestOverall = Math.max(0, ...[...streaks.values()].map((x) => x.current));

  return (
    <Sheet open={open} onClose={onClose} title="Historial de puntos">
      <PointsSummary />
      <p className={s.note}>Lo que no haces no resta puntos. Queda anotado en «¿Por qué no lo hice?», sin castigo. Canjear una recompensa no baja tu total.</p>
      <div className={s.bars} aria-label="Puntos de los últimos 14 días">
        {last14.map((d) => (
          <div key={d} className={s.barCol} title={`${d}: ${perDay.get(d) ?? 0} puntos`}>
            <div className={`${s.bar} ${d === today ? s.today : ''}`} style={{ height: `${Math.max(4, ((perDay.get(d) ?? 0) / max) * 64)}px` }} />
          </div>
        ))}
      </div>
      {bestOverall > 0 && <p className={s.streakNote}><Icon name="flame" size={16} /> Tu racha más larga activa: {bestOverall}</p>}
      {allDays.length === 0 && <p className="muted">Todavía no hay puntos. Completa un hábito para empezar.</p>}
      <div className={s.list}>
        {allDays.map((day) => {
          const list = earnedByDay.get(day) ?? [];
          const spent = spentByDay.get(day) ?? [];
          return (
            <section key={day}>
              <h3 className={s.dayHead}>
                <span>{day === today ? 'Hoy' : longDayLabel(day)}</span>
                <span>+{list.reduce((a, e) => a + e.points, 0)}{spent.length > 0 && ` · −${spent.reduce((a, r) => a + r.cost, 0)}`}</span>
              </h3>
              {list.map((e) => (
                <div key={e.id} className={s.item}>
                  <Icon name={KIND_ICON[e.kind]} size={16} />
                  <span className={s.itemLabel}>{e.label}<small> · {KIND_LABEL[e.kind]}</small></span>
                  <strong>+{e.points}</strong>
                </div>
              ))}
              {spent.map((r) => (
                <div key={r.id} className={s.item}>
                  <Icon name="gift" size={16} />
                  <span className={s.itemLabel}>{r.label}<small> · Canje de recompensa</small></span>
                  <strong>−{r.cost}</strong>
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </Sheet>
  );
}
