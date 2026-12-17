import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDayPlan, useGoals, useNow, useReminders, useToday } from '../db/hooks';
import { saveDayPlan } from '../db/repo';
import { greeting, normalizePriorities, suggestPriorities, PRIORITY_COUNT } from '../lib/plan';
import { addDays, longDayLabel } from '../lib/dates';
import { hhmm } from '../lib/format';
import { Button, Card, Chip, Input, Row } from '../ui/kit';
import { PriorityList, WhyCard } from '../ui/Focus';
import { Icon } from '../ui/Icons';
import { Sun } from '../ui/Art';
import { useCelebrate } from '../ui/Celebrate';
import s from './arranque.module.css';

const WAKE = [
  { key: 'water', label: 'Un vaso de agua', icon: 'pulse' },
  { key: 'light', label: 'Luz natural', icon: 'today' },
  { key: 'clothes', label: 'Ropa preparada', icon: 'box' },
] as const;

/** Arranque de la mañana: pocas cosas, letra grande y un botón enorme. */
export function Arranque() {
  const today = useToday();
  const now = useNow();
  const nav = useNavigate();
  const celebrate = useCelebrate();
  const plan = useDayPlan(today);
  const prev = useDayPlan(addDays(today, -1));
  const goals = useGoals();
  const reminders = useReminders();
  const [draft, setDraft] = useState<string[]>(['', '', '']);
  const wake = plan?.wake ?? { water: false, light: false, clothes: false, step: false };
  const hasPlan = (plan?.priorities.length ?? 0) > 0;
  const first = plan?.priorities[0];

  useEffect(() => { if (hasPlan) setDraft(['', '', '']); }, [hasPlan]);
  const suggestions = suggestPriorities({ goals, reminders, day: today, previousPlan: prev });

  async function setWake(key: keyof typeof wake) {
    await saveDayPlan(today, { wake: { ...wake, [key]: !wake[key] } });
  }
  async function savePriorities() {
    const list = normalizePriorities(draft);
    if (list.length) await saveDayPlan(today, { priorities: list, prioDone: list.map(() => false) });
  }
  async function start() {
    await saveDayPlan(today, { startedAt: plan?.startedAt ?? Date.now() });
    celebrate({ label: 'Start' });
    setTimeout(() => nav('/hoy'), 700);
  }

  return (
    <>
      <header className={s.top}>
        <div>
          <p className={s.kicker}>Rise & shine</p>
          <h1>{greeting(now)}</h1>
          <p className={s.date}>{longDayLabel(today)}</p>
        </div>
        <Sun size={90} />
      </header>

      <WhyCard plan={plan} day={today} big />

      <section className={s.sec}>
        <h2>Tus 3 prioridades</h2>
        {hasPlan ? (
          <PriorityList plan={plan} day={today} editable={false} />
        ) : (
          <Card className={s.draft}>
            <p className="muted">Anoche no las elegiste. Escribe hasta {PRIORITY_COUNT} ahora, sin pensar demasiado:</p>
            {draft.map((v, i) => (
              <Input key={i} value={v} onChange={(e) => setDraft(draft.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Prioridad ${i + 1}`} aria-label={`Prioridad ${i + 1}`} />
            ))}
            {suggestions.length > 0 && (
              <Row>{suggestions.slice(0, 4).map((sg) => <Chip key={sg} onClick={() => { const i = draft.findIndex((d) => !d.trim()); if (i >= 0) setDraft(draft.map((x, j) => (j === i ? sg : x))); }}>{sg}</Chip>)}</Row>
            )}
            <Button variant="forest" onClick={() => void savePriorities()} disabled={!draft.some((d) => d.trim())}>Guardar prioridades</Button>
          </Card>
        )}
      </section>

      <section className={s.sec}>
        <h2>Rutina de despertar</h2>
        <div className={s.checks}>
          {WAKE.map((w) => (
            <button key={w.key} type="button" className={`${s.check} ${wake[w.key] ? s.on : ''}`} onClick={() => void setWake(w.key)} aria-pressed={wake[w.key]}>
              <span className={s.box}>{wake[w.key] ? <Icon name="check" size={22} strokeWidth={3.4} /> : <Icon name={w.icon} size={22} />}</span>
              {w.label}
            </button>
          ))}
          <button type="button" className={`${s.check} ${wake.step ? s.on : ''}`} onClick={() => void setWake('step')} aria-pressed={wake.step}>
            <span className={s.box}>{wake.step ? <Icon name="check" size={22} strokeWidth={3.4} /> : <Icon name="flag" size={22} />}</span>
            <span>Primer paso de 2 minutos{first && <small className={s.small}>Empieza por: {first}</small>}</span>
          </button>
        </div>
      </section>

      <div className={s.go}>
        <Button variant="accent" size="big" block onClick={() => void start()}>
          <Icon name="arrow" size={28} strokeWidth={3} /> Start
        </Button>
        {plan?.startedAt && <p className="muted">Ya empezaste hoy a las {hhmm(plan.startedAt)}. ¡Sigue así!</p>}
      </div>
    </>
  );
}
