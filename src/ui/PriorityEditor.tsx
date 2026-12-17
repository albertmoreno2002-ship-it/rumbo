import { useEffect, useMemo, useState } from 'react';
import { useDayPlan, useGoals, useReminders } from '../db/hooks';
import { saveDayPlan } from '../db/repo';
import { addDays, type DayKey } from '../lib/dates';
import { normalizePriorities, suggestPriorities } from '../lib/plan';
import { Button, Row, Sheet } from './kit';
import { PriorityFields } from './PriorityFields';

/** Hoja para elegir o cambiar las prioridades de un día. */
export function PriorityEditor({ day, open, onClose }: { day: DayKey; open: boolean; onClose: () => void }) {
  const plan = useDayPlan(day);
  const prev = useDayPlan(addDays(day, -1));
  const goals = useGoals();
  const reminders = useReminders();
  const [draft, setDraft] = useState<string[]>(['', '', '']);
  useEffect(() => { setDraft(open ? [...(plan?.priorities ?? []), '', '', ''].slice(0, 3) : ['', '', '']); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const suggestions = useMemo(() => suggestPriorities({ goals, reminders, day, previousPlan: prev }), [goals, reminders, day, prev]);
  async function save() {
    const list = normalizePriorities(draft);
    // Si una prioridad se conserva, se conserva también su marca de hecha.
    const old = plan?.priorities ?? [];
    await saveDayPlan(day, { priorities: list, prioDone: list.map((p) => { const i = old.indexOf(p); return i >= 0 ? plan?.prioDone[i] ?? false : false; }) });
    onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title="Elegir prioridades">
      <p className="muted" style={{ marginBottom: 12 }}>Elige hasta 3 prioridades para hoy.</p>
      <PriorityFields values={draft} onChange={setDraft} suggestions={suggestions} />
      <Row style={{ justifyContent: 'flex-end', marginTop: 8 }}>
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="accent" onClick={() => void save()} disabled={!draft.some((d) => d.trim())}>Guardar</Button>
      </Row>
    </Sheet>
  );
}
