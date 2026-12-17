import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useGoals, useToday } from '../db/hooks';
import { rescheduleGoal } from '../db/repo';
import { nextYear, pickReviewYear, yearReview } from '../lib/yearReview';
import { pct } from '../lib/format';
import { Button, Card, ProgressBar, Row } from '../ui/kit';
import { PeriodStepper } from '../ui/PeriodStepper';
import { Icon } from '../ui/Icons';
import { Sprout } from '../ui/Art';
import s from './repaso.module.css';

/** Repaso anual: las metas del año que no se cumplieron y la opción de pasarlas al año siguiente. */
export function RepasoAnio() {
  const today = useToday();
  const goals = useGoals();
  const [params, setParams] = useSearchParams();
  const year = /^\d{4}$/.test(params.get('p') ?? '') ? params.get('p')! : pickReviewYear(goals, today);
  const next = nextYear(year);
  const review = useMemo(() => yearReview(goals, year), [goals, year]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [moved, setMoved] = useState(0);
  const [busy, setBusy] = useState(false);

  // Por defecto, todas las no cumplidas están marcadas para pasar: se desmarca la que se quiera dejar.
  useEffect(() => { setPicked(new Set(review.pending.map((p) => p.goal.id))); }, [review.pending.length, year]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (id: string) => setPicked((cur) => { const n = new Set(cur); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  async function move() {
    setBusy(true);
    try {
      const ids = review.pending.filter((p) => picked.has(p.goal.id)).map((p) => p.goal.id);
      for (const id of ids) await rescheduleGoal(id, next);
      setMoved(ids.length);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.page}>
      <header className={s.top}>
        <div>
          <p className={s.kicker}>Repaso guiado</p>
          <h1>Repaso anual</h1>
        </div>
        <Sprout size={80} />
      </header>
      <PeriodStepper horizon="year" period={year} onChange={(p) => { setMoved(0); setParams({ p }, { replace: true }); }} format={(p) => `Año ${p}`} />

      <Card>
        <p><strong>{review.done.length} de {review.total}</strong> metas anuales cumplidas en {year}.</p>
        {review.total === 0 && <p className="muted">Ese año no tiene metas anuales.</p>}
      </Card>

      {moved > 0 && <p className={s.ok} role="status"><Icon name="check" size={16} strokeWidth={3} /> {moved === 1 ? 'Pasaste 1 meta' : `Pasaste ${moved} metas`} a {next}. Las encuentras en el tablero de {next}.</p>}

      {review.pending.length > 0 ? (
        <section aria-labelledby="h-nc">
          <h2 id="h-nc" style={{ marginBottom: 8 }}>Metas no cumplidas</h2>
          <div className={s.goals}>
            {review.pending.map(({ goal, progress }) => (
              <Card key={goal.id} tight>
                <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <input type="checkbox" checked={picked.has(goal.id)} onChange={() => toggle(goal.id)} aria-label={`Pasar «${goal.title}» a ${next}`} style={{ width: 22, height: 22, marginTop: 2, accentColor: 'var(--accent)' }} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <Link to={`/meta/${goal.id}`}>{goal.title}</Link>
                    <ProgressBar value={progress} />
                    <span className="muted">{pct(progress)} de avance</span>
                  </span>
                </label>
              </Card>
            ))}
          </div>
          <Row style={{ justifyContent: 'flex-end', marginTop: 12 }}>
            <Button variant="accent" disabled={busy || picked.size === 0} onClick={() => void move()}>
              Pasar {picked.size === 1 ? '1 meta' : `${picked.size} metas`} a {next}
            </Button>
          </Row>
          <p className="muted" style={{ marginTop: 8 }}>Las metas mensuales y semanales de cada una se quedan en {year}: en {next} las vuelves a dividir con calma.</p>
        </section>
      ) : (
        review.total > 0 && <p className={s.ok}><Icon name="check" size={16} strokeWidth={3} /> No queda ninguna meta anual sin cumplir en {year}. ¡Buen año!</p>
      )}

      {review.done.length > 0 && (
        <section aria-labelledby="h-ok">
          <h2 id="h-ok" style={{ marginBottom: 8 }}>Metas cumplidas</h2>
          <div className={s.goals}>
            {review.done.map((g) => <Card key={g.id} tight><Link to={`/meta/${g.id}`}>{g.title}</Link></Card>)}
          </div>
        </section>
      )}
    </div>
  );
}
