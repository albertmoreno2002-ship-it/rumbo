import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useGoalTree } from '../db/hooks';
import { pct } from '../lib/format';
import { GOAL_NOUN, defaultPeriod } from '../lib/periods';
import { ancestors, derivedStatus, descendants, goalProgress, hasParts } from '../lib/progress';
import { childHorizon, hasPeriod, periodLabel, shiftPeriod, toDayKey, periodKeyFor, parentPeriod, weekStart, type Horizon } from '../lib/dates';
import { deleteGoal, newId, rescheduleGoal, setGoalDone, setGoalPeriod, setSubtasks, updateGoal } from '../db/repo';
import { Button, Card, CategoryChip, Chip, IconButton, Input, ProgressBar, Row, Sheet } from '../ui/kit';
import { ArtBadge } from '../ui/ArtBadge';
import { artFor } from '../lib/artFor';
import { effectivePriority, PRIORITY_META, sortByPriority } from '../lib/priority';
import { GoalCard } from '../ui/GoalCard';
import { GoalForm } from '../ui/GoalForm';
import { PeriodStepper } from '../ui/PeriodStepper';
import { Icon } from '../ui/Icons';
import { useCelebrate } from '../ui/Celebrate';
import { Cherries } from '../ui/Art';
import { deleteGoalConfirm, runIfConfirmed } from '../lib/confirm';
import s from './detalle.module.css';

const CHILD_TITLE: Record<Horizon, string> = { year: 'Metas del año', month: 'Metas del mes', week: 'Metas de la semana', day: 'Metas del día' };
const STATUS_LABEL = { pending: 'Pendiente', doing: 'En curso', done: 'Hecha', rescheduled: 'Reprogramada' } as const;

export function MetaDetalle() {
  const { id } = useParams();
  const nav = useNavigate();
  const celebrate = useCelebrate();
  const { goals, tree, byId } = useGoalTree();
  const goal = id ? byId.get(id) : undefined;
  const [editOpen, setEditOpen] = useState(false);
  const [childOpen, setChildOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);
  const [movePeriod, setMovePeriod] = useState('');
  const [sub, setSub] = useState('');

  if (!goal) {
    return (
      <Card>
        <h2>Meta no encontrada</h2>
        <p className="muted">Puede que se haya eliminado.</p>
        <Button onClick={() => nav('/anio')} variant="accent" style={{ marginTop: 12 }}>Volver al tablero</Button>
      </Card>
    );
  }

  const progress = goalProgress(goal, tree);
  const status = derivedStatus(goal, tree);
  const parts = hasParts(goal, tree);
  const leafNoSubs = !parts;
  const kids = sortByPriority(tree.get(goal.id) ?? [], byId);
  const imp = effectivePriority(goal, byId);
  const ch = childHorizon(goal.horizon);
  const undated = !hasPeriod(goal.horizon, goal.period);
  const confirmCopy = deleteGoalConfirm(goal.title, descendants(goal.id, tree).length);
  const crumbs = ancestors(goal, byId).reverse();

  const childDefault = (): string => {
    if (!ch) return goal.period;
    const t = periodKeyFor(ch, toDayKey());
    if (parentPeriod(ch, t) === goal.period) return t; // el periodo actual, si cuelga de esta meta
    if (ch === 'month') return `${goal.period}-01`;
    if (ch === 'week') return periodKeyFor('week', `${goal.period}-04`);
    return weekStart(goal.period);
  };

  async function toggleDone() {
    const done = status === 'done';
    await setGoalDone(goal!.id, !done);
    if (!done) celebrate({ points: goal!.points, label: 'Hecho' });
  }

  async function addSub() {
    const t = sub.trim();
    if (!t) return;
    await setSubtasks(goal!.id, [...goal!.subtasks, { id: newId(), title: t, done: false }]);
    setSub('');
  }

  async function toggleSub(sid: string) {
    const next = goal!.subtasks.map((x) => (x.id === sid ? { ...x, done: !x.done } : x));
    await setSubtasks(goal!.id, next);
    const t = next.find((x) => x.id === sid)!;
    if (t.done) celebrate({ label: 'Bien' });
  }

  return (
    <div className={s.page}>
      <nav className={s.crumbs} aria-label="Ruta">
        <Link to="/anio">Tablero</Link>
        {crumbs.map((c) => (<span key={c.id}> / <Link to={`/meta/${c.id}`}>{c.title}</Link></span>))}
      </nav>

      <Card imp={imp} className={s.head}>
        <div className={s.chips}>
          <CategoryChip category={goal.category} />
          <Chip>{periodLabel(goal.horizon, goal.period)}</Chip>
          <Chip>Importancia {PRIORITY_META[imp].label.toLowerCase()}</Chip>
          <Chip color={status === 'done' ? '#b9de9c' : status === 'rescheduled' ? '#ffd96b' : undefined}>{STATUS_LABEL[status]}</Chip>
        </div>
        <div className={s.titleRow}>
          <h1 className={s.title}>{goal.title}</h1>
          <ArtBadge art={artFor(goal.title, goal.category)} imp={imp} size={84} />
        </div>
        {goal.why ? (
          <blockquote className={s.why}><span className={s.q}>“</span>{goal.why}</blockquote>
        ) : (
          <button className={s.addWhy} type="button" onClick={() => setEditOpen(true)}>+ Añade tu «por qué»</button>
        )}
        {goal.measure && (
          <p className={s.measure}><span>¿Cómo sé que lo logré?</span> {goal.measure}</p>
        )}
        <div className={s.progress}>
          <ProgressBar value={progress} />
          <strong className="display">{pct(progress)}</strong>
        </div>
        {!leafNoSubs && <p className={s.note}>El avance se calcula con sus {kids.length && ch ? GOAL_NOUN[ch].many : ''}{kids.length && goal.subtasks.length ? ' y ' : ''}{goal.subtasks.length ? 'subtareas' : ''}.</p>}
        <Row>
          {!parts && (
            <Button variant={status === 'done' ? 'plain' : 'accent'} onClick={toggleDone}>
              <Icon name={status === 'done' ? 'undo' : 'check'} size={18} strokeWidth={3} /> {status === 'done' ? 'Reabrir' : 'Marcar como hecha'}
            </Button>
          )}
          <Button size="small" onClick={() => setEditOpen(true)}><Icon name="edit" size={16} /> Editar</Button>
          <Button size="small" onClick={() => { setMovePeriod(undated ? defaultPeriod(goal.horizon) : shiftPeriod(goal.horizon, goal.period, 1)); setMoveOpen(true); }}>
            <Icon name="clock" size={16} /> {undated ? 'Fijar fecha' : 'Reprogramar'}
          </Button>
          <IconButton icon="trash" label="Eliminar meta" onClick={() => setDelOpen(true)} />
        </Row>
        {goal.rescheduledFrom && <p className={s.note}>Reprogramada desde {periodLabel(goal.horizon, goal.rescheduledFrom)}.</p>}
      </Card>

      {leafNoSubs && status !== 'done' && (
        <Card tight>
          <label className={s.sliderLabel}>
            <span>Avance manual: <strong>{pct(goal.manualProgress)}</strong></span>
            <input type="range" min={0} max={100} step={5} value={goal.manualProgress} onChange={(e) => void updateGoal(goal.id, { manualProgress: Number(e.target.value) })} />
          </label>
        </Card>
      )}

      <section className={s.section}>
        <h2>Subtareas</h2>
        <Card tight className={s.subs}>
          <AnimatePresence initial={false}>
            {goal.subtasks.map((t) => (
              <motion.div key={t.id} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }} className={s.subRow}>
                <button type="button" className={`${s.box} ${t.done ? s.boxOn : ''}`} onClick={() => void toggleSub(t.id)} aria-pressed={t.done} aria-label={`${t.done ? 'Desmarcar' : 'Marcar'} «${t.title}»`}>
                  {t.done && <Icon name="check" size={16} strokeWidth={3.5} />}
                </button>
                <span className={t.done ? s.struck : ''}>{t.title}</span>
                <button type="button" className={s.rm} aria-label={`Quitar «${t.title}»`} onClick={() => void setSubtasks(goal.id, goal.subtasks.filter((x) => x.id !== t.id))}>
                  <Icon name="x" size={16} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
          <form className={s.subAdd} onSubmit={(e) => { e.preventDefault(); void addSub(); }}>
            <Input value={sub} onChange={(e) => setSub(e.target.value)} placeholder="Añadir subtarea…" aria-label="Nueva subtarea" />
            <Button variant="forest" type="submit" size="small" aria-label="Añadir subtarea"><Icon name="plus" size={18} strokeWidth={3} /></Button>
          </form>
        </Card>
      </section>

      {ch && (
        <section className={s.section}>
          <h2>{CHILD_TITLE[ch]}</h2>
          <div className={s.list}>
            {kids.map((k) => <GoalCard key={k.id} goal={k} tree={tree} byId={byId} showPeriod />)}
            {kids.length === 0 && (
              <div className={s.empty}><Cherries size={80} /><p>Desglósala en {GOAL_NOUN[ch].many}.</p></div>
            )}
          </div>
          <Button variant="forest" block onClick={() => setChildOpen(true)}><Icon name="plus" size={18} strokeWidth={3} /> Añadir {GOAL_NOUN[ch].one}</Button>
        </section>
      )}

      <GoalForm open={editOpen} onClose={() => setEditOpen(false)} goals={goals} initial={goal} />
      {ch && <GoalForm open={childOpen} onClose={() => setChildOpen(false)} goals={goals} defaults={{ horizon: ch, period: childDefault(), parentId: goal.id, category: goal.category }} />}

      <Sheet open={moveOpen} onClose={() => setMoveOpen(false)} title={undated ? 'Fijar fecha' : 'Reprogramar meta'}>
        <p className="muted" style={{ marginBottom: 12 }}>{undated ? 'Elige el periodo en el que quieres cumplir esta meta.' : 'Elige el nuevo periodo. Quedará marcada como reprogramada: nada se oculta.'}</p>
        <PeriodStepper horizon={goal.horizon} period={movePeriod} onChange={setMovePeriod} />
        <Row style={{ justifyContent: 'flex-end', marginTop: 16 }}>
          <Button variant="ghost" onClick={() => setMoveOpen(false)}>Cancelar</Button>
          <Button variant="accent" disabled={movePeriod === goal.period} onClick={async () => { await (undated ? setGoalPeriod(goal.id, movePeriod) : rescheduleGoal(goal.id, movePeriod)); setMoveOpen(false); }}>{undated ? 'Fijar' : 'Mover'}</Button>
        </Row>
      </Sheet>

      <Sheet open={delOpen} onClose={() => setDelOpen(false)} title={confirmCopy.title}>
        <div>
          <p style={{ marginBottom: 12 }}>{confirmCopy.message}</p>
          <Row style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setDelOpen(false)}>{confirmCopy.cancel}</Button>
            <Button variant="danger" onClick={async () => { await runIfConfirmed(true, async () => { await deleteGoal(goal.id); nav('/anio', { replace: true }); }); }}>{confirmCopy.confirm}</Button>
          </Row>
        </div>
      </Sheet>
    </div>
  );
}
