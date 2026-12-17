import { useEffect, useState } from 'react';
import type { Habit, HabitKind } from '../lib/types';
import { createHabit, updateHabit } from '../db/repo';
import { Button, Chip, ErrorText, Field, Input, Row, Sheet } from './kit';
import { Icon } from './Icons';

const ICONS = ['dumbbell', 'shirt', 'box', 'broom', 'bath', 'pot', 'bed', 'list', 'video', 'camera', 'send', 'today', 'star', 'flame', 'pulse'];

export function HabitForm({ open, onClose, initial, kind: kindProp }: { open: boolean; onClose: () => void; initial?: Habit; kind?: HabitKind }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<HabitKind>('daily');
  const [points, setPoints] = useState(10);
  const [target, setTarget] = useState(3);
  const [icon, setIcon] = useState('star');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setName(initial?.name ?? '');
    setKind(initial?.kind ?? kindProp ?? 'daily');
    setPoints(initial?.points ?? (kindProp === 'weekly' ? 30 : 10));
    setTarget(initial?.target ?? 3);
    setIcon(initial?.icon ?? 'star');
  }, [open, initial, kindProp]);

  async function save() {
    if (!name.trim()) return setError('Ponle un nombre.');
    if (points < 1) return setError('Los puntos deben ser al menos 1.');
    if (initial) await updateHabit(initial.id, { name: name.trim(), points, target: kind === 'weekly' ? Math.max(1, target) : 1, icon });
    else await createHabit({ name, kind, points, target, icon });
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'Editar hábito' : 'Nuevo hábito'}>
      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="Nombre">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Leer 10 minutos" autoFocus />}</Field>
        {!initial && (
          <Field label="Tipo">
            {() => (
              <Row>
                <Chip on={kind === 'daily'} onClick={() => { setKind('daily'); setPoints(10); }}>Diario</Chip>
                <Chip on={kind === 'weekly'} onClick={() => { setKind('weekly'); setPoints(30); }}>Semanal</Chip>
              </Row>
            )}
          </Field>
        )}
        {kind === 'weekly' && (
          <Field label="Veces por semana">{(id) => <Input id={id} type="number" min={1} max={14} value={target} onChange={(e) => setTarget(Number(e.target.value))} />}</Field>
        )}
        <Field label="Puntos al completarlo">{(id) => <Input id={id} type="number" min={1} max={500} value={points} onChange={(e) => setPoints(Number(e.target.value))} />}</Field>
        <Field label="Icono">
          {() => (
            <Row>
              {ICONS.map((i) => (
                <button key={i} type="button" onClick={() => setIcon(i)} aria-pressed={icon === i} aria-label={i}
                  style={{ width: 44, height: 44, borderRadius: 12, border: '2px solid var(--line)', background: icon === i ? 'var(--accent)' : 'var(--paper)', color: icon === i ? 'var(--accent-ink)' : 'var(--ink)', display: 'grid', placeItems: 'center' }}>
                  <Icon name={i} size={22} />
                </button>
              ))}
            </Row>
          )}
        </Field>
        <ErrorText>{error}</ErrorText>
        <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
          {initial ? <Button variant="danger" onClick={async () => { await updateHabit(initial.id, { archived: true }); onClose(); }}>Archivar</Button> : <span />}
          <Row>
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button variant="accent" type="submit">Guardar</Button>
          </Row>
        </Row>
      </form>
    </Sheet>
  );
}
