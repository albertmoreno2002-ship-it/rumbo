import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDayPlan, useGoalTree, useHabitLogs, useHabits, usePointEvents, useReminders, useNow, useToday } from '../db/hooks';
import { saveDayPlan } from '../db/repo';
import { DEFAULT_CLOSE_TIME, PRIORITY_COUNT, normalizePriorities, suggestPriorities, tomorrowOf } from '../lib/plan';
import { classify } from '../lib/reminders';
import { dayKeyOfTime, longDayLabel, periodKeyFor } from '../lib/dates';
import { derivedStatus } from '../lib/progress';
import { hhmm } from '../lib/format';
import { Button, Card, Field, Input, Row, Select, TimeSelect24 } from '../ui/kit';
import { PriorityFields } from '../ui/PriorityFields';
import { useSetting } from '../db/hooks';
import { setSetting } from '../db/repo';
import { PriorityList, useMainGoal } from '../ui/Focus';
import { useResolver } from '../ui/Resolver';
import { useCelebrate } from '../ui/Celebrate';
import { Moon } from '../ui/Art';
import { Icon } from '../ui/Icons';
import s from './cierre.module.css';

const STEPS = ['Hoy', 'Mañana', 'Intención'];

/** Cierre de la noche: tres pasos cortos (menos de 3 minutos). */
export function Cierre() {
  const today = useToday();
  const tomorrow = tomorrowOf(today);
  const now = useNow();
  const planToday = useDayPlan(today);
  const planTomorrow = useDayPlan(tomorrow);
  const { goals, tree } = useGoalTree();
  const reminders = useReminders();
  const habits = useHabits().filter((h) => h.kind === 'daily');
  const logs = useHabitLogs();
  const events = usePointEvents();
  const resolver = useResolver();
  const celebrate = useCelebrate();
  const mainNow = useMainGoal(planToday, today);
  const closeTime = useSetting('closeTime', DEFAULT_CLOSE_TIME);

  const [step, setStep] = useState(0);
  const [finished, setFinished] = useState(false);
  const [prios, setPrios] = useState<string[]>(['', '', '']);
  const [intention, setIntention] = useState('');
  const [mainId, setMainId] = useState('');
  const [loaded, setLoaded] = useState(false);

  // Carga una sola vez lo que ya hubiera para mañana.
  useEffect(() => {
    if (loaded || planTomorrow === undefined && planToday === undefined) return;
    const p = planTomorrow;
    if (p) {
      setPrios([...p.priorities, '', '', ''].slice(0, PRIORITY_COUNT));
      setIntention(p.intention);
      setMainId(p.mainGoalId ?? '');
    }
    setLoaded(true);
  }, [planTomorrow, planToday, loaded]);

  const pointsToday = events.filter((e) => e.day === today).reduce((a, e) => a + e.points, 0);
  const habitsDone = habits.filter((h) => logs.some((l) => l.id === `${h.id}:${today}` && l.done)).length;
  const open = reminders.filter((r) => r.status === 'open');
  const stillOpenToday = open.filter((r) => ['overdue', 'today'].includes(classify(r, now)));
  const tomorrowReminders = open.filter((r) => dayKeyOfTime(r.dueAt) === tomorrow).sort((a, b) => a.dueAt - b.dueAt);
  const wk = periodKeyFor('week', tomorrow);
  const weekGoals = goals.filter((g) => g.horizon === 'week' && g.period === wk && derivedStatus(g, tree) !== 'done');
  const dayGoals = goals.filter((g) => g.horizon === 'day' && g.period === tomorrow);
  const suggestions = useMemo(() => suggestPriorities({ goals, reminders, day: tomorrow, previousPlan: planToday }), [goals, reminders, tomorrow, planToday]);
  const years = goals.filter((g) => g.horizon === 'year');

  async function finish() {
    const list = normalizePriorities(prios);
    await saveDayPlan(tomorrow, { priorities: list, prioDone: list.map(() => false), intention: intention.trim(), mainGoalId: mainId || null });
    await saveDayPlan(today, { closedAt: Date.now() });
    celebrate({ label: 'Buenas noches' });
    setFinished(true);
  }

  if (finished) {
    const list = normalizePriorities(prios);
    return (
      <div className={s.end}>
        <Moon size={160} />
        <h1>Buenas noches</h1>
        {list.length > 0 ? (
          <>
            <p className="muted">Mañana empiezas con:</p>
            <ol className={s.endList}>{list.map((p) => <li key={p}>{p}</li>)}</ol>
          </>
        ) : (
          <p className="muted">Mañana empieza en blanco: elegirás tus prioridades por la mañana.</p>
        )}
        {intention.trim() && <p className={s.quote}>“{intention.trim()}”</p>}
        <Link to="/hoy"><Button variant="forest">Ir a Hoy</Button></Link>
      </div>
    );
  }

  return (
    <>
      <header className={s.top}>
        <div>
          <p className={s.kicker}>Unos 2 minutos</p>
          <h1>Cierre de la noche</h1>
          <p className="muted">{longDayLabel(today)}</p>
        </div>
        <Moon size={84} />
      </header>

      <ol className={s.steps} aria-label="Pasos">
        {STEPS.map((t, i) => (
          <li key={t} className={`${s.step} ${i === step ? s.cur : ''} ${i < step ? s.past : ''}`} aria-current={i === step ? 'step' : undefined}>
            <span>{i < step ? <Icon name="check" size={14} strokeWidth={3.5} /> : i + 1}</span> {t}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <>
          <Card className={s.stats}>
            <div><strong>{pointsToday}</strong><span>puntos hoy</span></div>
            <div><strong>{habitsDone}/{habits.length}</strong><span>hábitos</span></div>
            <div><strong>{stillOpenToday.length}</strong><span>pendientes</span></div>
          </Card>
          {(planToday?.priorities.length ?? 0) > 0 && (
            <section className={s.sec}>
              <h2>Tus prioridades de hoy</h2>
              <PriorityList plan={planToday} day={today} />
            </section>
          )}
          {stillOpenToday.length > 0 ? (
            <Card className={s.warn}>
              <p>{stillOpenToday.length === 1 ? 'Queda 1 recordatorio abierto' : `Quedan ${stillOpenToday.length} recordatorios abiertos`}. Ciérralos antes de dormir: Hecho, Reprogramar o No hecho.</p>
              <Button variant="accent" onClick={() => resolver.openOverdue()}>Resolver ahora</Button>
            </Card>
          ) : (
            <p className={s.ok}><Icon name="check" size={18} strokeWidth={3} /> Todo cerrado por hoy.</p>
          )}
          <Button variant="forest" size="big" block onClick={() => setStep(1)}>Siguiente <Icon name="arrow" size={22} strokeWidth={3} /></Button>
        </>
      )}

      {step === 1 && (
        <>
          <section className={s.sec}>
            <h2>Lo que viene mañana</h2>
            <Card tight>
              {tomorrowReminders.map((r) => <p key={r.id} className={s.line}><Icon name="clock" size={14} /> <strong>{hhmm(r.dueAt)}</strong> {r.title}</p>)}
              {dayGoals.map((g) => <p key={g.id} className={s.line}><Icon name="flag" size={14} /> {g.title}</p>)}
              {weekGoals.slice(0, 4).map((g) => <p key={g.id} className={s.line}><Icon name="goals" size={14} /> <span className="muted">Semana:</span> {g.title}</p>)}
              {tomorrowReminders.length + dayGoals.length + weekGoals.length === 0 && <p className="muted">Mañana está en blanco. Buen momento para decidir qué importa.</p>}
            </Card>
          </section>
          <section className={s.sec}>
            <h2>Prioridades para mañana</h2>
            <Card className={s.inputs}>
              <PriorityFields values={prios} onChange={setPrios} suggestions={suggestions} />
            </Card>
          </section>
          <Row style={{ justifyContent: 'space-between' }}>
            <Button variant="ghost" onClick={() => setStep(0)}>Atrás</Button>
            <Row>
              <Button variant="ghost" onClick={() => setStep(2)}>Saltar este paso</Button>
              <Button variant="forest" onClick={() => setStep(2)} disabled={!prios.some((p) => p.trim())}>Siguiente <Icon name="arrow" size={18} strokeWidth={3} /></Button>
            </Row>
          </Row>
        </>
      )}

      {step === 2 && (
        <>
          <Field label="Meta principal de mañana">
            {(id) => (
              <Select id={id} value={mainId} onChange={(e) => setMainId(e.target.value)}>
                <option value="">{mainNow ? `Igual que hoy: ${mainNow.title}` : '— sin definir —'}</option>
                {years.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Hora de tu cierre de la noche">
            {(id) => <TimeSelect24 id={id} label="Hora del cierre" value={closeTime} onChange={(v) => void setSetting('closeTime', v)} />}
          </Field>
          <Field label="Una frase de intención para mañana">
            {(id) => <Input id={id} value={intention} onChange={(e) => setIntention(e.target.value)} maxLength={120} placeholder="Ej.: Empiezo aunque no tenga ganas." autoFocus />}
          </Field>
          <Row style={{ justifyContent: 'space-between' }}>
            <Button variant="ghost" onClick={() => setStep(1)}>Atrás</Button>
            <Button variant="accent" size="big" onClick={() => void finish()}><Icon name="moon" size={22} /> Cerrar el día</Button>
          </Row>
        </>
      )}
    </>
  );
}
