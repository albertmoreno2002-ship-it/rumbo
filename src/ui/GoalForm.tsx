import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, type Category, type Goal, type Priority } from '../lib/types';
import { CATEGORY_META } from '../lib/categories';
import { parentHorizon, periodLabel, type Horizon } from '../lib/dates';
import { createGoal, updateGoal } from '../db/repo';
import { Button, Chip, ErrorText, Field, Input, PriorityPicker, Row, Select, Sheet, Textarea } from './kit';
import { PeriodStepper } from './PeriodStepper';

export interface GoalFormDefaults {
  horizon: Horizon;
  period: string;
  parentId?: string | null;
  category?: Category;
}

const HORIZON_NAME: Record<Horizon, string> = { year: 'anual', month: 'mensual', week: 'semanal', day: 'diaria' };

export function GoalForm({ open, onClose, goals, initial, defaults }: { open: boolean; onClose: () => void; goals: Goal[]; initial?: Goal; defaults?: GoalFormDefaults }) {
  const horizon = initial?.horizon ?? defaults?.horizon ?? 'year';
  const [title, setTitle] = useState('');
  const [why, setWhy] = useState('');
  const [measure, setMeasure] = useState('');
  const [category, setCategory] = useState<Category>('creatividad');
  // Se parte del periodo pedido: así la etiqueta del periodo es válida desde el primer dibujo (aunque la hoja esté cerrada).
  const [period, setPeriod] = useState(initial?.period ?? defaults?.period ?? '2027');
  const [parentId, setParentId] = useState<string>('');
  const [points, setPoints] = useState(10);
  const [priority, setPriority] = useState<Priority>('mid');
  const [error, setError] = useState('');

  useEffect(() => {
    // Al cerrar se limpia: el texto de antes no debe reaparecer al volver a abrir otro formulario.
    if (!open) { setError(''); setTitle(''); setWhy(''); setMeasure(''); setPoints(0); return; }
    setError('');
    setTitle(initial?.title ?? '');
    setWhy(initial?.why ?? '');
    setMeasure(initial?.measure ?? '');
    setCategory(initial?.category ?? defaults?.category ?? 'creatividad');
    setPeriod(initial?.period ?? defaults?.period ?? '2027');
    setParentId(initial?.parentId ?? defaults?.parentId ?? '');
    setPoints(initial?.points ?? 0);
    setPriority(initial?.priority ?? goals.find((g) => g.id === (defaults?.parentId ?? ''))?.priority ?? 'mid');
  }, [open, initial, defaults?.period, defaults?.horizon, defaults?.parentId, defaults?.category]); // eslint-disable-line react-hooks/exhaustive-deps

  const ph = parentHorizon(horizon);
  const parentOptions = useMemo(
    () => (ph ? goals.filter((g) => g.horizon === ph).sort((a, b) => a.period.localeCompare(b.period) || a.order - b.order) : []),
    [goals, ph],
  );

  async function save() {
    if (!title.trim()) return setError('Ponle un título a la meta.');
    const pts = points > 0 ? points : undefined;
    if (initial) {
      await updateGoal(initial.id, { title: title.trim(), why: why.trim(), measure: measure.trim(), category, period, parentId: parentId || null, points: pts ?? initial.points, priority });
    } else {
      await createGoal({ title, why, measure, horizon, period, parentId: parentId || null, category, points: pts, priority });
    }
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'Editar meta' : `Nueva meta ${HORIZON_NAME[horizon]}`}>
      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="Título">{(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej.: Viajar a París" autoFocus />}</Field>
        <Field label="Por qué (tu motivación)">
          {(id) => <Textarea id={id} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="¿Por qué te importa? Esto es lo que leerás cuando cueste." />}
        </Field>
        <Field label="¿Cómo sé que lo logré? (opcional)">
          {(id) => <Input id={id} value={measure} maxLength={140} onChange={(e) => setMeasure(e.target.value)} placeholder="Ej.: Tengo el vuelo reservado y 800 € ahorrados." />}
        </Field>
        <Field label="Categoría">
          {() => (
            <Row>
              {CATEGORIES.map((c) => (
                <Chip key={c} color={CATEGORY_META[c].color} on={category === c} onClick={() => setCategory(c)}>{CATEGORY_META[c].label}</Chip>
              ))}
            </Row>
          )}
        </Field>
        <Field label="Importancia (el color de la tarjeta)">{() => <PriorityPicker value={priority} onChange={setPriority} />}</Field>
        <Field label={`Periodo (${periodLabel(horizon, period)})`}>{() => <PeriodStepper horizon={horizon} period={period} onChange={setPeriod} />}</Field>
        {ph && (
          <Field label="Cuelga de (meta madre)">
            {(id) => (
              <Select id={id} value={parentId} onChange={(e) => setParentId(e.target.value)}>
                <option value="">— ninguna —</option>
                {parentOptions.map((g) => <option key={g.id} value={g.id}>{g.title} · {periodLabel(g.horizon, g.period)}</option>)}
              </Select>
            )}
          </Field>
        )}
        <Field label="Puntos al completarla (vacío = automático)">
          {(id) => <Input id={id} type="number" inputMode="numeric" min={0} max={1000} value={points || ''} onChange={(e) => setPoints(Number(e.target.value))} placeholder="Automático" />}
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
