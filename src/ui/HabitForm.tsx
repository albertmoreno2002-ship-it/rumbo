import { useEffect, useState } from 'react';
import type { Habit, HabitKind } from '../lib/types';
import { createHabit, updateHabit } from '../db/repo';
import { Button, Chip, ErrorText, Field, Input, Row, Select, Sheet } from './kit';
import { useGoals } from '../db/hooks';
import { periodLabel } from '../lib/dates';
import { Icon } from './Icons';

const ICON_NAME: Record<string, string> = { dumbbell: 'Mancuerna', shirt: 'Camiseta', box: 'Caja', broom: 'Escoba', bath: 'Bañera', pot: 'Olla', bed: 'Cama', list: 'Lista', video: 'Vídeo', camera: 'Cámara', send: 'Enviar', today: 'Sol', star: 'Estrella', flame: 'Llama', pulse: 'Pulso' };
const ICONS = ['dumbbell', 'shirt', 'box', 'broom', 'bath', 'pot', 'bed', 'list', 'video', 'camera', 'send', 'today', 'star', 'flame', 'pulse'];

export function HabitForm({ open, onClose, initial, kind: kindProp }: { open: boolean; onClose: () => void; initial?: Habit; kind?: HabitKind }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<HabitKind>('daily');
  const [points, setPoints] = useState(10);
  const [target, setTarget] = useState(3);
  const [icon, setIcon] = useState('star');
  const [goalId, setGoalId] = useState('');
  const goals = useGoals().filter((g) => g.horizon === 'month').sort((a, b) => a.period.localeCompare(b.period) || a.order - b.order);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) { setName(''); setError(''); return; }
    setError('');
    setName(initial?.name ?? '');
    setKind(initial?.kind ?? kindProp ?? 'daily');
    setPoints(initial?.points ?? (kindProp === 'weekly' ? 30 : 10));
    setTarget(initial?.target ?? 3);
    setIcon(initial?.icon ?? 'star');
    setGoalId(initial?.goalId ?? '');
  }, [open, initial, kindProp]);

  async function save() {
    if (!name.trim()) return setError('Ponle un nombre.');
    if (points < 1) return setError('Los puntos deben ser al menos 1.');
    if (initial) await updateHabit(initial.id, { name: name.trim(), points, target: kind === 'weekly' ? Math.max(1, target) : 1, icon, goalId: kind === 'weekly' ? goalId || null : null });
    else await createHabit({ name, kind, points, target, icon, goalId: kind === 'weekly' ? goalId || null : null });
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
        {kind === 'weekly' && goals.length > 0 && (
          <Field label="Meta mensual a la que ayuda (opcional)">
            {(id) => (
              <Select id={id} value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                <option value="">Ninguna</option>
                {goals.map((g) => <option key={g.id} value={g.id}>{g.title} · {periodLabel('month', g.period)}</option>)}
              </Select>
            )}
          </Field>
        )}
        <Field label="Puntos al completarlo">{(id) => <Input id={id} type="number" min={1} max={500} value={points} onChange={(e) => setPoints(Number(e.target.value))} />}</Field>
        <Field label="Icono">
          {() => (
            <Row>
              {ICONS.map((i) => (
                <button key={i} type="button" onClick={() => setIcon(i)} aria-pressed={icon === i} aria-label={`Icono: ${ICON_NAME[i] ?? i}`}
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
