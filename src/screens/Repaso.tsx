import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useGoals, useHabitLogs, usePointEvents, useReminders, useReviews, useToday } from '../db/hooks';
import { saveReview } from '../db/repo';
import { periodKeyFor, shiftPeriod, addDays } from '../lib/dates';
import { reviewPeriodLabel } from '../lib/periods';
import { reviewStats, type ReviewKind } from '../lib/review';
import { Button, Card, Field, ProgressBar, Row, Textarea } from '../ui/kit';
import { PeriodStepper } from '../ui/PeriodStepper';
import { useCelebrate } from '../ui/Celebrate';
import { Sprout } from '../ui/Art';
import s from './repaso.module.css';

/** El repaso mensual se hace el día 1 sobre el mes que acaba de terminar. */
export function defaultReviewPeriod(kind: ReviewKind, today: string): string {
  if (kind === 'week') return periodKeyFor('week', today);
  return today.endsWith('-01') ? periodKeyFor('month', addDays(today, -1)) : periodKeyFor('month', today);
}

const QUESTIONS = [
  { key: 'done', label: '¿Qué cumplí?', ph: 'Lo que sí salió, aunque sea pequeño.' },
  { key: 'notDone', label: '¿Qué no cumplí?', ph: 'Sin juicio: solo anótalo.' },
  { key: 'why', label: '¿Por qué?', ph: 'La causa real, no la excusa cómoda.' },
  { key: 'adjust', label: '¿Qué ajusto?', ph: 'Una o dos cosas concretas para el próximo periodo.' },
] as const;

export function Repaso() {
  const { kind: kindParam } = useParams();
  const kind: ReviewKind = kindParam === 'mes' || kindParam === 'month' ? 'month' : 'week';
  const today = useToday();
  const nav = useNavigate();
  const celebrate = useCelebrate();
  const [params, setParams] = useSearchParams();
  const period = params.get('p') ?? defaultReviewPeriod(kind, today);
  const events = usePointEvents();
  const logs = useHabitLogs();
  const reminders = useReminders();
  const goals = useGoals();
  const reviews = useReviews();
  const existing = reviews.find((r) => r.id === `${kind}:${period}`);
  const [answers, setAnswers] = useState({ done: '', notDone: '', why: '', adjust: '' });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setAnswers({ done: existing?.done ?? '', notDone: existing?.notDone ?? '', why: existing?.why ?? '', adjust: existing?.adjust ?? '' });
    setSaved(false);
  }, [existing?.id, existing?.updatedAt, period, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const st = reviewStats(kind, period, { events, logs, reminders, goals });
  const prevPeriod = shiftPeriod(kind, period, -1);

  async function save() {
    await saveReview(kind, period, answers);
    celebrate({ label: 'Repaso guardado' });
    setSaved(true);
  }

  return (
    <div className={s.page}>
      <header className={s.top}>
        <div>
          <p className={s.kicker}>Repaso guiado</p>
          <h1>Repaso {kind === 'week' ? 'semanal' : 'mensual'}</h1>
          <p className={s.period}>{reviewPeriodLabel(kind, period)}</p>
        </div>
        <Sprout size={88} />
      </header>

      <PeriodStepper horizon={kind} period={period} onChange={(p) => setParams({ p }, { replace: true })} />

      <Card className={s.stats}>
        <div><strong>{st.points}</strong><span>puntos</span></div>
        <div><strong>{st.habitDays}</strong><span>hábitos hechos</span></div>
        <div><strong>{st.weeklyReached}</strong><span>metas semanales</span></div>
        <div><strong>{st.remindersDone}</strong><span>recordatorios hechos</span></div>
        <div><strong>{st.remindersNotDone}</strong><span>no hechos</span></div>
        <div><strong className={s.small}>{st.topReason ?? '—'}</strong><span>motivo principal</span></div>
      </Card>

      {st.goals.length > 0 && (
        <Card tight className={s.goals}>
          {st.goals.map((g) => (
            <div key={g.id}><Link to={`/meta/${g.id}`}>{g.title}</Link><ProgressBar value={g.progress} label={g.title} /></div>
          ))}
        </Card>
      )}

      <form onSubmit={(e) => { e.preventDefault(); void save(); }} className={s.form}>
        {QUESTIONS.map((q) => (
          <Field key={q.key} label={q.label}>
            {(id) => <Textarea id={id} value={answers[q.key]} onChange={(e) => setAnswers({ ...answers, [q.key]: e.target.value })} placeholder={q.ph} />}
          </Field>
        ))}
        <Row style={{ justifyContent: 'space-between' }}>
          <Button variant="ghost" onClick={() => nav('/mas/repasos')}>Volver</Button>
          <Button variant="accent" type="submit">{existing ? 'Actualizar repaso' : 'Guardar repaso'}</Button>
        </Row>
        {saved && <p className={s.ok}>Guardado. Ajusta una cosa y sigue.</p>}
      </form>
      <button type="button" className={s.prev} onClick={() => setParams({ p: prevPeriod }, { replace: true })}>← Ver el periodo anterior</button>
    </div>
  );
}
