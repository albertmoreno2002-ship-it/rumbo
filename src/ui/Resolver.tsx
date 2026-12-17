import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { db } from '../db/db';
import { useGoals, useLiveQuery, useNow } from '../db/hooks';
import { completeReminderById, notDoneReminderById, rescheduleReminderById } from '../db/repo';
import { classify, rescheduleCount } from '../lib/reminders';
import { fromLocalInput, quickSlots, relativeDue, toLocalInput } from '../lib/format';
import { REASONS, REASON_LABEL, type Reason } from '../lib/types';
import { Button, Chip, ErrorText, Field, Input, Row, Sheet } from './kit';
import { Icon } from './Icons';
import { useCelebrate } from './Celebrate';
import s from './resolver.module.css';

export type ResolveMode = 'choose' | 'reschedule' | 'notdone';
interface Ctx { open: (id: string, mode?: ResolveMode, queue?: boolean) => void; openOverdue: () => void }
const ResolverCtx = createContext<Ctx>({ open: () => {}, openOverdue: () => {} });
export const useResolver = () => useContext(ResolverCtx);

/**
 * Cierre obligatorio: un recordatorio solo se cierra con Hecho, Reprogramar (fecha y hora nuevas)
 * o No hecho (motivo de la lista). La hoja se puede cerrar, pero el recordatorio sigue vencido.
 */
export function ResolverProvider({ children }: { children: ReactNode }) {
  const [cur, setCur] = useState<{ id: string; mode: ResolveMode; queue: boolean } | null>(null);
  const rows = useLiveQuery(() => db.reminders.toArray(), []);
  const now = useNow();
  const loc = useLocation();
  const open = useCallback((id: string, mode: ResolveMode = 'choose', queue = false) => setCur({ id, mode, queue }), []);

  const reminders = useMemo(() => (rows ?? []).filter((r) => !r.deleted), [rows]);
  const overdue = useMemo(() => reminders.filter((r) => classify(r, now) === 'overdue').sort((a, b) => a.dueAt - b.dueAt), [reminders, now]);

  const openOverdue = useCallback(() => {
    if (overdue[0]) open(overdue[0].id, 'choose', true);
  }, [overdue, open]);

  // Al abrir la app (y al volver tras más de 5 min en segundo plano) los vencidos salen solos.
  const armed = useRef(true);
  const focusFlow = loc.pathname === '/arranque' || loc.pathname === '/cierre';
  useEffect(() => {
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 5 * 60_000) armed.current = true;
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  useEffect(() => {
    if (rows === undefined || !armed.current || focusFlow) return;
    armed.current = false;
    if (overdue.length > 0 && !cur) open(overdue[0].id, 'choose', true);
  }, [rows, overdue, cur, focusFlow, open]);

  const current = cur ? reminders.find((r) => r.id === cur.id) : undefined;

  // Al cerrarse el actual, en modo cola pasa al siguiente vencido; si no, se cierra la hoja.
  useEffect(() => {
    if (!cur || rows === undefined) return;
    if (current && current.status === 'open') return;
    const next = cur.queue ? overdue.find((r) => r.id !== cur.id) : undefined;
    setCur(next ? { id: next.id, mode: 'choose', queue: true } : null);
  }, [cur, current, rows, overdue]);

  // Al reprogramar, el recordatorio sigue «abierto» (solo cambia de hora): hay que cerrar la hoja a mano, o pasar al siguiente en la cola.
  const advance = useCallback(() => {
    setCur((c) => {
      if (!c) return null;
      const next = c.queue ? overdue.find((r) => r.id !== c.id) : undefined;
      return next ? { id: next.id, mode: 'choose', queue: true } : null;
    });
  }, [overdue]);

  const value = useMemo(() => ({ open, openOverdue }), [open, openOverdue]);
  return (
    <ResolverCtx.Provider value={value}>
      {children}
      <ResolveSheet id={cur?.id ?? null} mode={cur?.mode ?? 'choose'} remaining={cur?.queue ? Math.max(0, overdue.length - 1) : 0} onClose={() => setCur(null)} onResolved={advance} onMode={(m) => setCur((c) => (c ? { ...c, mode: m } : c))} />
    </ResolverCtx.Provider>
  );
}

function ResolveSheet({ id, mode, remaining, onClose, onResolved, onMode }: { id: string | null; mode: ResolveMode; remaining: number; onClose: () => void; onResolved: () => void; onMode: (m: ResolveMode) => void }) {
  const row = useLiveQuery(() => (id ? db.reminders.get(id) : undefined), [id]);
  const goals = useGoals();
  const now = useNow(10_000);
  const celebrate = useCelebrate();
  const [when, setWhen] = useState('');
  const [reason, setReason] = useState<Reason | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    setReason(null);
    setNote('');
    setWhen(toLocalInput(Date.now() + 3_600_000));
  }, [id, mode]);

  const r = row && !row.deleted ? row : undefined;
  const goal = r?.goalId ? goals.find((g) => g.id === r.goalId) : undefined;

  async function done() {
    if (!r) return;
    const res = await completeReminderById(r.id);
    if (res.ok) celebrate({ points: r.points, label: 'Hecho' });
    else setError(res.error);
  }
  async function reschedule() {
    if (!r) return;
    const res = await rescheduleReminderById(r.id, fromLocalInput(when));
    if (!res.ok) setError(res.error);
    else onResolved();
  }
  async function notDone() {
    if (!r) return;
    const res = await notDoneReminderById(r.id, reason, note);
    if (!res.ok) setError(res.error);
  }

  return (
    <Sheet open={!!id && !!r && r.status === 'open'} onClose={onClose} title={mode === 'reschedule' ? 'Reprogramar' : mode === 'notdone' ? '¿Por qué no se hizo?' : 'Ciérralo'}>
      {r && (
        <div className={s.wrap}>
          <div className={s.what}>
            <h3>{r.title}</h3>
            <p className={`${s.when} ${classify(r, now) === 'overdue' ? s.late : ''}`}>
              <Icon name="clock" size={14} /> {relativeDue(r.dueAt, now)}
              {rescheduleCount(r) > 0 && ` · reprogramado ${rescheduleCount(r)}×`}
            </p>
            {goal && <Chip>↳ {goal.title}</Chip>}
            {remaining > 0 && <p className={s.queue}>Después de este, {remaining} más.</p>}
          </div>

          {mode === 'choose' && (
            <div className={s.choose}>
              <p className="muted">Elige qué pasó con este recordatorio: Hecho, Reprogramar o No hecho.</p>
              <Button variant="forest" size="big" block onClick={() => void done()}><Icon name="check" size={24} strokeWidth={3} /> Hecho</Button>
              <Button block onClick={() => onMode('reschedule')}><Icon name="clock" size={20} /> Reprogramar</Button>
              <Button block onClick={() => onMode('notdone')}><Icon name="x" size={20} /> No hecho</Button>
            </div>
          )}

          {mode === 'reschedule' && (
            <form onSubmit={(e) => { e.preventDefault(); void reschedule(); }}>
              <Field label="Nueva fecha y hora (obligatorio)">
                {(fid) => <Input id={fid} type="datetime-local" value={when} min={toLocalInput(now)} onChange={(e) => { setWhen(e.target.value); setError(''); }} required />}
              </Field>
              <Row>
                {quickSlots(now).map((q) => <Chip key={q.label} onClick={() => { setWhen(toLocalInput(q.at)); setError(''); }} on={when === toLocalInput(q.at)}>{q.label}</Chip>)}
              </Row>
              <ErrorText>{error}</ErrorText>
              <Row style={{ justifyContent: 'space-between', marginTop: 14 }}>
                <Button variant="ghost" onClick={() => onMode('choose')}>Atrás</Button>
                <Button variant="accent" type="submit">Reprogramar</Button>
              </Row>
            </form>
          )}

          {mode === 'notdone' && (
            <form onSubmit={(e) => { e.preventDefault(); void notDone(); }}>
              <fieldset className={s.reasons}>
                <legend className={s.legend}>Motivo (obligatorio)</legend>
                {REASONS.map((k) => (
                  <label key={k} className={`${s.reason} ${reason === k ? s.reasonOn : ''}`}>
                    <input type="radio" name="reason" value={k} checked={reason === k} onChange={() => { setReason(k); setError(''); }} />
                    {REASON_LABEL[k]}
                  </label>
                ))}
              </fieldset>
              <Field label="Una línea, si quieres (opcional)">
                {(fid) => <Input id={fid} value={note} maxLength={140} onChange={(e) => setNote(e.target.value)} placeholder="Ej.: reunión que se alargó" />}
              </Field>
              <ErrorText>{error}</ErrorText>
              <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
                <Button variant="ghost" onClick={() => onMode('choose')}>Atrás</Button>
                <Button variant="accent" type="submit" disabled={!reason}>Guardar</Button>
              </Row>
            </form>
          )}
        </div>
      )}
    </Sheet>
  );
}
