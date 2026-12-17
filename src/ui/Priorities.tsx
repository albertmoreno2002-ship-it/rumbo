import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useChecklists, useDayPlan, useGoalTree } from '../db/hooks';
import { addListSlot, addPrioritySlot, newId, removePrioritySlot, togglePrioritySlot, updateChecklist } from '../db/repo';
import { periodLabel, type DayKey } from '../lib/dates';
import { derivedStatus } from '../lib/progress';
import { MAX_SLOTS, addItem, editItem, getSlots, listProgress, moveItem, removeItem, toggleItem, type Slot } from '../lib/slots';
import type { Checklist } from '../lib/types';
import { Button, Chip, Field, Input, Row, Select, Sheet } from './kit';
import { Icon } from './Icons';
import { useCelebrate } from './Celebrate';
import s from './priorities.module.css';

// ───────────────────────── Una lista de pendientes ─────────────────────────

/** Pendientes de una lista: marcar, editar, subir/bajar, eliminar y añadir (Enter añade el siguiente). */
export function ChecklistBody({ list, editable = true, autoFocus }: { list: Checklist; editable?: boolean; autoFocus?: boolean }) {
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const change = (fn: Parameters<typeof updateChecklist>[1]) => void updateChecklist(list.id, fn);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const id = newId();
    const value = text;
    setText('');
    change((items) => addItem(items, value, id));
    input.current?.focus(); // Enter deja el cursor listo para el siguiente
  }
  function saveEdit(id: string) {
    change((items) => editItem(items, id, draft));
    setEditing(null);
  }

  return (
    <>
      {list.items.length > 0 && (
        <ul className={s.items} aria-label={`Pendientes de ${list.title}`}>
          {list.items.map((it, i) => (
            <li key={it.id} className={`${s.item} ${it.done ? s.itemDone : ''}`}>
              <button type="button" className={s.box} aria-pressed={it.done} disabled={!editable} onClick={() => change((items) => toggleItem(items, it.id))} aria-label={`${it.done ? 'Desmarcar' : 'Marcar como hecho'}: ${it.text}`}>
                <i>{it.done && <Icon name="check" size={16} strokeWidth={4} />}</i>
              </button>
              {editing === it.id ? (
                <Input
                  className={s.edit}
                  value={draft}
                  maxLength={120}
                  aria-label={`Editar: ${it.text}`}
                  autoFocus
                  onChange={(e) => setDraft(e.target.value)}
                  onBlur={() => saveEdit(it.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { e.preventDefault(); saveEdit(it.id); }
                    if (e.key === 'Escape') { e.stopPropagation(); setEditing(null); }
                  }}
                />
              ) : (
                <button type="button" className={s.itemText} disabled={!editable} onClick={() => { setEditing(it.id); setDraft(it.text); }} aria-label={`Editar: ${it.text}`}>{it.text}</button>
              )}
              {editable && editing !== it.id && (
                <>
                  <button type="button" className={s.mini} disabled={i === 0} aria-label={`Subir: ${it.text}`} onClick={() => change((items) => moveItem(items, it.id, -1))}><Icon name="arrow" size={16} style={{ transform: 'rotate(-90deg)' }} /></button>
                  <button type="button" className={s.mini} disabled={i === list.items.length - 1} aria-label={`Bajar: ${it.text}`} onClick={() => change((items) => moveItem(items, it.id, 1))}><Icon name="arrow" size={16} style={{ transform: 'rotate(90deg)' }} /></button>
                  <button type="button" className={s.mini} aria-label={`Eliminar: ${it.text}`} onClick={() => change((items) => removeItem(items, it.id))}><Icon name="trash" size={17} /></button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <form className={s.add} onSubmit={submit}>
          <Input ref={input} value={text} maxLength={120} placeholder="Añadir pendiente…" aria-label={`Nuevo pendiente en ${list.title}`} autoFocus={autoFocus} enterKeyHint="next" onChange={(e) => setText(e.target.value)} />
          <Button type="submit" size="small" disabled={!text.trim()} aria-label="Añadir pendiente"><Icon name="plus" size={16} strokeWidth={3} /></Button>
        </form>
      )}
    </>
  );
}

function ListCard({ list, n, onRemove, editable }: { list: Checklist; n: number; onRemove: () => void; editable: boolean }) {
  const prog = listProgress(list.items);
  return (
    <div className={s.card}>
      <div className={s.head}>
        <span className={s.num} aria-hidden="true">{n}</span>
        <div className={s.headText}>
          <span className={s.title}>{list.title}</span>
          <span className={`${s.count} ${prog.complete ? s.countOk : ''}`} aria-live="polite">{prog.total ? prog.label : 'Aún sin pendientes'}</span>
        </div>
        {editable && <button type="button" className={s.mini} aria-label={`Quitar la lista ${list.title}`} onClick={onRemove}><Icon name="trash" size={18} /></button>}
      </div>
      <ChecklistBody list={list} editable={editable} />
    </div>
  );
}

// ───────────────────────── Las prioridades del día ─────────────────────────

/** Las prioridades del día (meta, lista de pendientes o nota). `editable` = se puede marcar, editar y quitar. */
export function PriorityList({ day, editable = true }: { day: DayKey; editable?: boolean }) {
  const plan = useDayPlan(day);
  const lists = useChecklists(day);
  const { byId } = useGoalTree();
  const celebrate = useCelebrate();
  const slots = getSlots(plan);
  const [removing, setRemoving] = useState<number | null>(null);
  if (slots.length === 0) return null;

  async function toggle(i: number) {
    if (await togglePrioritySlot(day, i)) celebrate({ label: 'Prioridad lista' });
  }
  const removeNow = (i: number) => { setRemoving(null); void removePrioritySlot(day, i); };

  const goalTitle = (sl: Slot) => (sl.ref && byId.get(sl.ref)?.title) || sl.text;
  return (
    <>
      <ol className={s.list}>
        {slots.map((sl, i) => {
          if (sl.kind === 'list') {
            const list = lists.find((c) => c.id === sl.ref);
            if (!list) return null;
            return (
              <li key={sl.ref ?? i}>
                <ListCard list={list} n={i + 1} editable={editable} onRemove={() => (list.items.length ? setRemoving(i) : removeNow(i))} />
              </li>
            );
          }
          const text = sl.kind === 'goal' ? goalTitle(sl) : sl.text;
          return (
            <li key={`${sl.kind}-${sl.ref ?? i}-${i}`}>
              <div className={`${s.row} ${sl.done ? s.done : ''}`}>
                <button type="button" className={s.toggle} onClick={() => void toggle(i)} aria-pressed={sl.done} disabled={!editable} aria-label={`${sl.done ? 'Desmarcar' : 'Marcar como hecha'} la prioridad ${i + 1}: ${text}`}>
                  <span className={s.num}>{sl.done ? <Icon name="check" size={18} strokeWidth={3.4} /> : i + 1}</span>
                </button>
                {sl.kind === 'goal' && sl.ref ? (
                  <Link to={`/meta/${sl.ref}`} className={s.text}><span className={s.kind}>Meta</span><motion.span animate={{ opacity: sl.done ? 0.55 : 1 }}>{text}</motion.span></Link>
                ) : (
                  <span className={s.text}><motion.span animate={{ opacity: sl.done ? 0.55 : 1 }}>{text}</motion.span></span>
                )}
                {editable && <button type="button" className={s.mini} aria-label={`Quitar la prioridad ${i + 1}: ${text}`} onClick={() => removeNow(i)}><Icon name="x" size={18} /></button>}
              </div>
            </li>
          );
        })}
      </ol>
      <Sheet open={removing !== null} onClose={() => setRemoving(null)} title="¿Quitar esta lista?">
        <p style={{ marginBottom: 14 }}>Se quitará la lista con sus {removing !== null ? lists.find((c) => c.id === slots[removing]?.ref)?.items.length ?? 0 : 0} pendientes. Esto no se puede deshacer.</p>
        <Row style={{ justifyContent: 'flex-end' }}>
          <Button variant="ghost" onClick={() => setRemoving(null)}>Cancelar</Button>
          <Button variant="danger" onClick={() => removing !== null && removeNow(removing)}>Quitar lista</Button>
        </Row>
      </Sheet>
    </>
  );
}

type Step = 'type' | 'goal' | 'note' | 'list';

/** Hoja «Agregar»: primero se elige el tipo (Meta, Lista de pendientes o Nota corta). */
export function AddPrioritySheet({ day, open, onClose, suggestions = [] }: { day: DayKey; open: boolean; onClose: () => void; suggestions?: string[] }) {
  const plan = useDayPlan(day);
  const lists = useChecklists(day);
  const { goals, tree } = useGoalTree();
  const [step, setStep] = useState<Step>('type');
  const [goalId, setGoalId] = useState('');
  const [note, setNote] = useState('');
  const [listId, setListId] = useState<string | null>(null);
  const [listName, setListName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) return;
    setStep('type'); setGoalId(''); setNote(''); setListId(null); setListName(''); setError('');
  }, [open]);

  const slots = getSlots(plan);
  const options = useMemo(
    () => goals.filter((g) => derivedStatus(g, tree) !== 'done').sort((a, b) => a.horizon.localeCompare(b.horizon) || a.order - b.order),
    [goals, tree],
  );
  const list = lists.find((c) => c.id === listId);

  /** Cerrar nunca deja una lista vacía a medias: si no tiene pendientes, se quita. */
  function close() {
    if (listId) {
      const idx = slots.findIndex((sl) => sl.kind === 'list' && sl.ref === listId);
      if (idx >= 0 && !(list?.items.length)) void removePrioritySlot(day, idx);
    }
    onClose();
  }
  async function chooseList() {
    const id = await addListSlot(day);
    if (!id) return setError(`Ya tienes ${MAX_SLOTS} prioridades.`);
    setListId(id);
    setStep('list');
  }
  async function addGoal() {
    const g = goals.find((x) => x.id === goalId);
    if (!g) return;
    if (slots.some((sl) => sl.kind === 'goal' && sl.ref === g.id)) return setError('Esa meta ya es una de tus prioridades.');
    if (!(await addPrioritySlot(day, { kind: 'goal', text: g.title, ref: g.id }))) return setError(`Ya tienes ${MAX_SLOTS} prioridades.`);
    onClose();
  }
  async function addNote(text = note) {
    if (!text.trim()) return;
    if (!(await addPrioritySlot(day, { kind: 'note', text }))) return setError(`Ya tienes ${MAX_SLOTS} prioridades.`);
    onClose();
  }

  const title = step === 'type' ? 'Agregar prioridad' : step === 'goal' ? 'Enlazar una meta' : step === 'note' ? 'Nota corta' : 'Lista de pendientes';
  return (
    <Sheet open={open} onClose={close} title={title}>
      {error && <p className="muted" role="alert" style={{ color: 'var(--accent)', fontWeight: 700, marginBottom: 10 }}>{error}</p>}
      {step === 'type' && (
        <div className={s.kinds}>
          <button type="button" className={s.kindBtn} onClick={() => { setError(''); setStep('goal'); }}><strong>Meta</strong><span>Enlaza una meta que ya tienes.</span></button>
          <button type="button" className={s.kindBtn} onClick={() => { setError(''); void chooseList(); }}><strong>Lista de pendientes</strong><span>Varias tareas sencillas: comprar leche, papas, huevos…</span></button>
          <button type="button" className={s.kindBtn} onClick={() => { setError(''); setStep('note'); }}><strong>Nota corta</strong><span>Una línea de texto libre.</span></button>
        </div>
      )}
      {step === 'goal' && (
        <>
          <Field label="Meta">
            {(id) => (
              <Select id={id} value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                <option value="">— elige una meta —</option>
                {options.map((g) => <option key={g.id} value={g.id}>{g.title} · {periodLabel(g.horizon, g.period)}</option>)}
              </Select>
            )}
          </Field>
          <Row style={{ justifyContent: 'space-between' }}>
            <Button variant="ghost" onClick={() => { setError(''); setStep('type'); }}>Atrás</Button>
            <Button variant="accent" disabled={!goalId} onClick={() => void addGoal()}>Agregar</Button>
          </Row>
        </>
      )}
      {step === 'note' && (
        <form onSubmit={(e) => { e.preventDefault(); void addNote(); }}>
          <Field label="¿Qué es importante hoy?">
            {(id) => <Input id={id} value={note} maxLength={80} autoFocus placeholder="Ej.: Llamar al dentista" onChange={(e) => setNote(e.target.value)} />}
          </Field>
          {suggestions.length > 0 && (
            <div className={s.ideas}>
              <p className="muted">Ideas (toca para añadir):</p>
              <Row>{suggestions.slice(0, 5).map((sg) => <Chip key={sg} onClick={() => void addNote(sg)}>{sg}</Chip>)}</Row>
            </div>
          )}
          <Row style={{ justifyContent: 'space-between' }}>
            <Button variant="ghost" onClick={() => { setError(''); setStep('type'); }}>Atrás</Button>
            <Button variant="accent" type="submit" disabled={!note.trim()}>Agregar</Button>
          </Row>
        </form>
      )}
      {step === 'list' && list && (
        <>
          <p className="muted" style={{ marginBottom: 10 }}>Escribe un pendiente y pulsa Enter para añadir el siguiente.</p>
          <div className={s.card} style={{ marginBottom: 12 }}>
            <ChecklistBody list={list} autoFocus />
            {list.items.length > 0 && <span className={s.count} aria-live="polite">{listProgress(list.items).label}</span>}
          </div>
          <Field label="Nombre de la lista (opcional)">
            {(id) => <Input id={id} value={listName} maxLength={40} placeholder="Ej.: Compras" onChange={(e) => setListName(e.target.value)} onBlur={() => listName.trim() && void updateChecklist(list.id, (i) => i, listName)} />}
          </Field>
          <Row style={{ justifyContent: 'flex-end' }}>
            <Button variant="accent" disabled={list.items.length === 0} onClick={() => { if (listName.trim()) void updateChecklist(list.id, (i) => i, listName); onClose(); }}>Listo</Button>
          </Row>
        </>
      )}
    </Sheet>
  );
}

/** Sección completa: las prioridades + el botón «Agregar». */
export function PrioritySection({ day, suggestions }: { day: DayKey; suggestions?: string[] }) {
  const plan = useDayPlan(day);
  const [open, setOpen] = useState(false);
  const count = getSlots(plan).length;
  return (
    <>
      <PriorityList day={day} />
      {count < MAX_SLOTS ? (
        <Button variant={count === 0 ? 'accent' : 'plain'} block onClick={() => setOpen(true)}><Icon name="plus" size={18} strokeWidth={3} /> Agregar</Button>
      ) : (
        <p className="muted">Ya tienes {MAX_SLOTS} prioridades.</p>
      )}
      <AddPrioritySheet day={day} open={open} onClose={() => setOpen(false)} suggestions={suggestions} />
    </>
  );
}
