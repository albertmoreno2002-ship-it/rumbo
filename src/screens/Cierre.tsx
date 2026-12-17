import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useChecklists, useDayPlan, useGoalTree, useHabitLogs, useHabits, usePointEvents, useReminders, useNow, useToday } from '../db/hooks';
import { passPendingToTomorrow, saveDayPlan } from '../db/repo';
import { DEFAULT_CLOSE_TIME, suggestPriorities, tomorrowOf } from '../lib/plan';
import { getSlots, listProgress, pendingItems } from '../lib/slots';
import { classify } from '../lib/reminders';
import { dayKeyOfTime, longDayLabel, periodKeyFor } from '../lib/dates';
import { derivedStatus } from '../lib/progress';
import { hhmm } from '../lib/format';
import { Button, Card, Field, Input, Row, Select, TimeSelect24 } from '../ui/kit';
import { PriorityList, PrioritySection } from '../ui/Priorities';
import { useSetting } from '../db/hooks';
import { setSetting } from '../db/repo';
import { useMainGoal } from '../ui/Focus';
import { useResolver } from '../ui/Resolver';
import { useCelebrate } from '../ui/Celebrate';
import { Moon } from '../ui/Art';
import { Icon } from '../ui/Icons';
import s from './cierre.module.css';

type StepId = 'hoy' | 'pasar' | 'manana' | 'intencion';
const STEP_LABEL: Record<StepId, string> = { hoy: 'Hoy', pasar: '¿Los paso a mañana?', manana: 'Mañana', intencion: 'Intención' };

/** Cierre de la noche: pasos cortos (menos de 3 minutos). Si quedan pendientes sin marcar en alguna lista, hay un paso más. */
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

  const listsToday = useChecklists(today);
  const [step, setStep] = useState(0);
  const [finished, setFinished] = useState(false);
  const [intention, setIntention] = useState('');
  const [mainId, setMainId] = useState('');
  const [loaded, setLoaded] = useState(false);
  /** null = aún sin decidir; número = cuántos pendientes se pasaron (0 = dijo que No). */
  const [passed, setPassed] = useState<number | null>(null);
  const [passedAny, setPassedAny] = useState(false);

  // Carga una sola vez lo que ya hubiera para mañana.
  useEffect(() => {
    if (loaded || planTomorrow === undefined && planToday === undefined) return;
    if (planTomorrow) {
      setIntention(planTomorrow.intention);
      setMainId(planTomorrow.mainGoalId ?? '');
    }
    setLoaded(true);
  }, [planTomorrow, planToday, loaded]);

  // Listas de hoy con pendientes sin marcar (solo las que son prioridad de hoy y siguen vivas).
  const pendingLists = useMemo(
    () => getSlots(planToday).filter((sl) => sl.kind === 'list').map((sl) => listsToday.find((c) => c.id === sl.ref)).filter((c): c is NonNullable<typeof c> => !!c && pendingItems(c.items).length > 0),
    [planToday, listsToday],
  );
  // El paso se queda en la lista aunque, tras pasar los pendientes, ya no cambie nada: así no se mueven los pasos al pulsar «Sí».
  const hasPass = pendingLists.length > 0 || passedAny;
  const steps: StepId[] = hasPass ? ['hoy', 'pasar', 'manana', 'intencion'] : ['hoy', 'manana', 'intencion'];
  const cur = steps[step];
  const next = () => setStep((n) => Math.min(n + 1, steps.length - 1));
  const back = () => setStep((n) => Math.max(n - 1, 0));
  const tomorrowSlots = getSlots(planTomorrow);
  const listsTomorrow = useChecklists(tomorrow);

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
    // Las prioridades de mañana ya se guardan al agregarlas; aquí solo van la intención y la meta principal.
    await saveDayPlan(tomorrow, { intention: intention.trim(), mainGoalId: mainId || null });
    await saveDayPlan(today, { closedAt: Date.now() });
    celebrate({ label: 'Buenas noches' });
    setFinished(true);
  }

  if (finished) {
    const list = tomorrowSlots.map((sl) => (sl.kind === 'list' ? (listsTomorrow.find((c) => c.id === sl.ref)?.title ?? sl.text) : sl.text));
    return (
      <div className={s.end}>
        <Moon size={160} />
        <h1>Buenas noches</h1>
        {list.length > 0 ? (
          <>
            <p className="muted">Mañana empiezas con:</p>
            <ol className={s.endList}>{list.map((p, i) => <li key={`${p}-${i}`}>{p}</li>)}</ol>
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
        {steps.map((id, i) => (
          <li key={id} className={`${s.step} ${i === step ? s.cur : ''} ${i < step ? s.past : ''}`} aria-current={i === step ? 'step' : undefined}>
            <span>{i < step ? <Icon name="check" size={14} strokeWidth={3.5} /> : i + 1}</span> {STEP_LABEL[id]}
          </li>
        ))}
      </ol>

      {cur === 'hoy' && (
        <>
          <Card className={s.stats}>
            <div><strong>{pointsToday}</strong><span>puntos hoy</span></div>
            <div><strong>{habitsDone}/{habits.length}</strong><span>hábitos</span></div>
            <div><strong>{stillOpenToday.length}</strong><span>pendientes</span></div>
          </Card>
          {(planToday?.priorities.length ?? 0) > 0 && (
            <section className={s.sec}>
              <h2>Tus prioridades de hoy</h2>
              <PriorityList day={today} />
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
          <Button variant="forest" size="big" block onClick={next}>Siguiente <Icon name="arrow" size={22} strokeWidth={3} /></Button>
        </>
      )}

      {cur === 'pasar' && (
        <>
          <section className={s.sec}>
            <h2>¿Los paso a mañana?</h2>
            <p className="muted">Te quedaron pendientes sin marcar. Las listas no pasan solas al día siguiente: tú decides.</p>
            {pendingLists.map((c) => (
              <Card key={c.id} tight>
                <p><strong>{c.title}</strong> · {listProgress(c.items).label}</p>
                <ul className={s.pendList}>{pendingItems(c.items).map((i) => <li key={i.id}>{i.text}</li>)}</ul>
              </Card>
            ))}
            {passed !== null && (
              <p className={s.ok}><Icon name="check" size={18} strokeWidth={3} /> {passed > 0 ? `Listo: ${passed === 1 ? 'se pasó 1 pendiente' : `se pasaron ${passed} pendientes`} a mañana.` : 'Listo: los pendientes se quedan en el día de hoy.'}</p>
            )}
          </section>
          <Row style={{ justifyContent: 'space-between' }}>
            <Button variant="ghost" onClick={back}>Atrás</Button>
            <Row>
              <Button variant="ghost" onClick={() => { setPassed((p) => p ?? 0); next(); }}>No</Button>
              <Button variant="forest" onClick={async () => { const n = await passPendingToTomorrow(today, tomorrow); setPassed((p) => (p ?? 0) + n); setPassedAny(true); next(); }}>Sí, pasarlos</Button>
            </Row>
          </Row>
        </>
      )}

      {cur === 'manana' && (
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
              <PrioritySection day={tomorrow} suggestions={suggestions} />
            </Card>
          </section>
          <Row style={{ justifyContent: 'space-between' }}>
            <Button variant="ghost" onClick={back}>Atrás</Button>
            <Row>
              <Button variant="ghost" onClick={next}>Saltar este paso</Button>
              <Button variant="forest" onClick={next} disabled={tomorrowSlots.length === 0}>Siguiente <Icon name="arrow" size={18} strokeWidth={3} /></Button>
            </Row>
          </Row>
        </>
      )}

      {cur === 'intencion' && (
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
            <Button variant="ghost" onClick={back}>Atrás</Button>
            <Button variant="accent" size="big" onClick={() => void finish()}><Icon name="moon" size={22} /> Cerrar el día</Button>
          </Row>
        </>
      )}
    </>
  );
}
