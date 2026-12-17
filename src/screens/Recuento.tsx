import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useGoals, useReminders } from '../db/hooks';
import { groupByWeekAndGoal, notDoneOf, summarizeReasons, topReasons } from '../lib/reasons';
import { rescheduleCount } from '../lib/reminders';
import { parseWeekKey, weekRangeLabel } from '../lib/dates';
import { REASON_LABEL } from '../lib/types';
import { Card, Chip } from '../ui/kit';
import { Cherries } from '../ui/Art';
import s from './recuento.module.css';

export function Recuento() {
  const reminders = useReminders();
  const goals = useGoals();
  const notDone = notDoneOf(reminders);
  const top = useMemo(() => topReasons(reminders), [reminders]);
  const groups = useMemo(() => groupByWeekAndGoal(reminders, goals), [reminders, goals]);
  const done = reminders.filter((r) => r.status === 'done').length;
  const resched = reminders.reduce((a, r) => a + rescheduleCount(r), 0);
  const slippery = reminders.filter((r) => rescheduleCount(r) >= 2).sort((a, b) => rescheduleCount(b) - rescheduleCount(a)).slice(0, 3);

  return (
    <div className={s.page}>
      <header className={s.top}>
        <div>
          <p className={s.kicker}>Recuento, sin juicio</p>
          <h1>¿Por qué no lo hice?</h1>
        </div>
        <Cherries size={96} />
      </header>

      <Card className={s.summary}>
        <h2>Lo que dicen tus datos</h2>
        <p>{summarizeReasons(reminders)}</p>
        <div className={s.stats}>
          <div><strong>{done}</strong><span>hechos</span></div>
          <div><strong>{notDone.length}</strong><span>no hechos</span></div>
          <div><strong>{resched}</strong><span>reprogramaciones</span></div>
        </div>
      </Card>

      {top.length > 0 && (
        <section className={s.section}>
          <h2>Motivos más frecuentes</h2>
          <Card tight className={s.bars}>
            {top.map((t) => (
              <div key={t.reason} className={s.barRow}>
                <span className={s.barLabel}>{REASON_LABEL[t.reason]}</span>
                <div className={s.track}><motion.div className={s.fill} initial={{ width: 0 }} animate={{ width: `${t.pct * 100}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} /></div>
                <span className={s.barNum}>{t.count}</span>
              </div>
            ))}
          </Card>
        </section>
      )}

      {slippery.length > 0 && (
        <section className={s.section}>
          <h2>Lo que se ha movido varias veces</h2>
          <Card tight>
            {slippery.map((r) => (
              <p key={r.id} className={s.slip}>«{r.title}» · reprogramado {rescheduleCount(r)} veces{r.status === 'open' ? ' · sigue abierto' : ''}</p>
            ))}
          </Card>
        </section>
      )}

      <section className={s.section}>
        <h2>Historial por semana y meta</h2>
        {groups.length === 0 && <p className="muted">Aún no hay recordatorios «no hechos». Cuando los haya, aquí verás el patrón, sin juicio.</p>}
        {groups.map((g) => (
          <Card key={g.week} className={s.week}>
            <h3 className={s.weekHead}>
              <span>Semana {parseWeekKey(g.week).week} <small>· {weekRangeLabel(g.week)}</small></span>
              <Chip>{g.total}</Chip>
            </h3>
            {g.goals.map((gg) => (
              <div key={gg.goalId ?? 'none'} className={s.goalBlock}>
                <div className={s.goalName}>↳ {gg.goalTitle}</div>
                {gg.items.map((r) => (
                  <div key={r.id} className={s.item}>
                    <span className={s.itemTitle}>{r.title}</span>
                    <Chip color="var(--accent-soft)">{REASON_LABEL[r.reason!]}</Chip>
                    {r.reasonNote && <q className={s.note}>{r.reasonNote}</q>}
                  </div>
                ))}
              </div>
            ))}
          </Card>
        ))}
      </section>
    </div>
  );
}
