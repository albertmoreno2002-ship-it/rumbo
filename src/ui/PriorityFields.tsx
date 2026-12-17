import { Chip, Field, Input, Row } from './kit';
import { PRIORITY_COUNT } from '../lib/plan';
import s from './priorityfields.module.css';

const HINTS = ['Lo más importante', 'Lo siguiente', 'Si da tiempo'];

/** Hasta 3 prioridades, cada una con su etiqueta visible («Prioridad 1»…). */
export function PriorityFields({ values, onChange, suggestions = [] }: { values: string[]; onChange: (v: string[]) => void; suggestions?: string[] }) {
  const padded = [...values, '', '', ''].slice(0, PRIORITY_COUNT);
  const add = (t: string) => {
    if (padded.some((p) => p.trim().toLowerCase() === t.toLowerCase())) return;
    const i = padded.findIndex((p) => !p.trim());
    if (i >= 0) onChange(padded.map((p, j) => (j === i ? t : p)));
  };
  return (
    <div className={s.wrap}>
      {padded.map((v, i) => (
        <Field key={i} label={`Prioridad ${i + 1}`}>
          {(id) => <Input id={id} value={v} maxLength={80} placeholder={HINTS[i]} onChange={(e) => onChange(padded.map((x, j) => (j === i ? e.target.value : x)))} />}
        </Field>
      ))}
      {suggestions.length > 0 && (
        <div className={s.ideas}>
          <p className="muted">Ideas (toca para añadir):</p>
          <Row>{suggestions.slice(0, 5).map((sg) => <Chip key={sg} onClick={() => add(sg)}>{sg}</Chip>)}</Row>
        </div>
      )}
    </div>
  );
}
