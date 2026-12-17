import { useEffect, useState } from 'react';
import { addReminder } from '../db/repo';
import { useGoals } from '../db/hooks';
import { fromLocalInput, quickSlots, toLocalInput } from '../lib/format';
import { periodLabel } from '../lib/dates';
import { Button, Chip, DateTimeField, ErrorText, Field, Input, Row, Select, Sheet } from './kit';

export function AddReminder({ open, onClose, goalId }: { open: boolean; onClose: () => void; goalId?: string | null }) {
  const goals = useGoals();
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState('');
  const [goal, setGoal] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) { setTitle(''); setError(''); return; }
    const d = new Date(Date.now() + 3_600_000);
    d.setMinutes(0, 0, 0);
    setTitle('');
    setWhen(toLocalInput(d.getTime()));
    setGoal(goalId ?? '');
    setError('');
  }, [open, goalId]);

  async function save() {
    const dueAt = fromLocalInput(when);
    if (dueAt === null) return setError('Elige fecha y hora.');
    const res = await addReminder({ title, dueAt, goalId: goal || null });
    if (!res.ok) return setError(res.error);
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title="Nuevo recordatorio">
      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="¿Qué quieres recordar?">{(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej.: Enviar propuesta" autoFocus />}</Field>
        <Field label="Cuándo">{(id) => <DateTimeField id={id} label="Hora" value={when} onChange={setWhen} />}</Field>
        <Row style={{ marginBottom: 12 }}>
          {quickSlots(Date.now()).map((q) => <Chip key={q.label} onClick={() => setWhen(toLocalInput(q.at))}>{q.label}</Chip>)}
        </Row>
        <Field label="Meta relacionada (opcional)">
          {(id) => (
            <Select id={id} value={goal} onChange={(e) => setGoal(e.target.value)}>
              <option value="">— ninguna —</option>
              {goals.filter((g) => g.horizon !== 'day').sort((a, b) => a.horizon.localeCompare(b.horizon) || a.period.localeCompare(b.period)).map((g) => (
                <option key={g.id} value={g.id}>{g.title} · {periodLabel(g.horizon, g.period)}</option>
              ))}
            </Select>
          )}
        </Field>
        <ErrorText>{error}</ErrorText>
        <Row style={{ justifyContent: 'flex-end', marginTop: 8 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="accent" type="submit">Guardar</Button>
        </Row>
      </form>
    </Sheet>
  );
}
