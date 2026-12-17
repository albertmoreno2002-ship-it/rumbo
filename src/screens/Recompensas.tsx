import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePointEvents, useRedemptions, useRewards } from '../db/hooks';
import { createReward, deleteReward, redeemReward, undoRedemption, updateReward } from '../db/repo';
import { REWARD_EXAMPLES, balance, canRedeem, exampleLabel } from '../lib/rewards';
import { longDayLabel } from '../lib/dates';
import type { Reward } from '../lib/types';
import { Button, Card, Chip, ErrorText, Field, Input, Row, Sheet } from '../ui/kit';
import { useCelebrate } from '../ui/Celebrate';
import { Icon } from '../ui/Icons';
import { Lemon } from '../ui/Art';
import s from './recompensas.module.css';


function RewardForm({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: Reward }) {
  const [name, setName] = useState('');
  const [cost, setCost] = useState('');
  const [error, setError] = useState('');
  const [armed, setArmed] = useState<string | null>(null);
  // Se rellena al abrir (sin useEffect: la hoja se vuelve a montar con `key`).
  const k = `${open}:${initial?.id ?? 'nuevo'}`;
  if (armed !== k) {
    setArmed(k);
    setName(initial?.name ?? '');
    setCost(initial ? String(initial.cost) : '');
    setError('');
  }
  async function save() {
    try {
      if (initial) await updateReward(initial.id, { name, cost: Number(cost) });
      else await createReward({ name, cost: Number(cost) });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'Editar recompensa' : 'Nueva recompensa'}>
      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {!initial && (
          <div style={{ marginBottom: 12 }}>
            <p className="muted" style={{ marginBottom: 6 }}>Ideas (toca para usar):</p>
            <Row>{REWARD_EXAMPLES.map((i) => <Chip key={i.name} onClick={() => { setName(i.name); setCost(String(i.cost)); }}>{exampleLabel(i)}</Chip>)}</Row>
          </div>
        )}
        <Field label="Nombre">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Café especial" maxLength={60} />}</Field>
        <Field label="Coste en puntos">{(id) => <Input id={id} type="number" inputMode="numeric" min={1} max={100000} value={cost} onChange={(e) => setCost(e.target.value)} placeholder="Ej.: 50" />}</Field>
        <ErrorText>{error}</ErrorText>
        <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
          {initial ? <Button variant="danger" onClick={async () => { await deleteReward(initial.id); onClose(); }}>Eliminar</Button> : <span />}
          <Row>
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button variant="accent" type="submit">Guardar</Button>
          </Row>
        </Row>
      </form>
    </Sheet>
  );
}

/** Recompensas: premios que defines tú y que se canjean con puntos. Canjear no baja el total ni el nivel. */
export function Recompensas() {
  const events = usePointEvents();
  const rewards = useRewards();
  const redemptions = useRedemptions();
  const celebrate = useCelebrate();
  const bal = balance(events, redemptions);
  const available = Math.max(0, bal.available);
  const [form, setForm] = useState<{ open: boolean; initial?: Reward }>({ open: false });
  const [confirm, setConfirm] = useState<Reward | null>(null);
  const [msg, setMsg] = useState('');

  async function addExample(e: { name: string; cost: number }) {
    try {
      await createReward(e);
      setMsg('');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : String(err));
    }
  }

  async function redeem(r: Reward) {
    const res = await redeemReward(r.id);
    setConfirm(null);
    if (res.ok) {
      setMsg('');
      celebrate({ label: `Canjeado: ${r.name}` });
    } else if (res.reason === 'insufficient') {
      setMsg(`Aún te faltan ${res.missing} puntos para «${r.name}».`);
    } else {
      setMsg('Esa recompensa ya no existe.');
    }
  }

  return (
    <div className={s.page}>
      <Link to="/mas" className={s.back}><Icon name="left" size={16} /> Más</Link>
      <header className={s.top}>
        <h1>Recompensas</h1>
        <Lemon size={80} />
      </header>

      <Card className={s.balance}>
        <div><strong>{available}</strong><span>puntos disponibles</span></div>
        <div><strong>{bal.total}</strong><span>total histórico</span></div>
      </Card>
      <p className="muted">Canjear gasta puntos disponibles. Tu total y tu nivel no bajan.</p>

      <section className={s.section} aria-labelledby="h-prem">
        <h2 id="h-prem">Tus recompensas</h2>
        {rewards.length === 0 && (
          <div className={s.examples}>
            <p className="muted">Aún no tienes recompensas. Toca un ejemplo para crearla al momento, o escribe la tuya:</p>
            <ul className={s.exampleList}>
              {REWARD_EXAMPLES.map((e) => (
                <li key={e.name}>
                  <button type="button" className={s.example} onClick={() => void addExample(e)} aria-label={`Crear la recompensa ${exampleLabel(e)}`}>
                    <Icon name="gift" size={20} />
                    <span>{exampleLabel(e)}</span>
                    <Icon name="plus" size={18} strokeWidth={3} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {rewards.map((r) => {
          const ok = canRedeem(bal, r.cost);
          return (
            <Card key={r.id} tight className={s.reward}>
              <div className={s.info}>
                <h3>{r.name}</h3>
                <span className={s.cost}><Icon name="star" size={14} /> {r.cost} puntos{!ok && <> · te faltan {r.cost - available}</>}</span>
              </div>
              <button type="button" className={s.edit} onClick={() => setForm({ open: true, initial: r })} aria-label={`Editar recompensa: ${r.name}`}><Icon name="edit" size={18} /></button>
              <Button variant={ok ? 'accent' : 'plain'} size="small" disabled={!ok} onClick={() => setConfirm(r)} aria-label={`Canjear ${r.name} por ${r.cost} puntos`}>Canjear</Button>
            </Card>
          );
        })}
        {msg && <ErrorText>{msg}</ErrorText>}
        <Button variant="accent" block onClick={() => setForm({ open: true })}><Icon name="plus" size={20} strokeWidth={3} /> Nueva recompensa</Button>
      </section>

      {redemptions.length > 0 && (
        <section className={s.section} aria-labelledby="h-can">
          <h2 id="h-can">Canjes</h2>
          <Card tight>
            {redemptions.slice(0, 20).map((c) => (
              <div key={c.id} className={s.canje}>
                <Icon name="gift" size={18} />
                <span className={s.info}><strong>{c.label}</strong><small>{longDayLabel(c.day)}</small></span>
                <span>−{c.cost}</span>
                <button type="button" className={s.edit} onClick={() => void undoRedemption(c.id)} aria-label={`Deshacer el canje de ${c.label}`}><Icon name="undo" size={16} /></button>
              </div>
            ))}
          </Card>
        </section>
      )}

      <RewardForm open={form.open} initial={form.initial} onClose={() => setForm({ open: false })} />

      <Sheet open={!!confirm} onClose={() => setConfirm(null)} title="¿Canjear esta recompensa?">
        {confirm && (
          <>
            <p style={{ marginBottom: 12 }}>«{confirm.name}» cuesta {confirm.cost} puntos. Te quedarán {Math.max(0, available - confirm.cost)} disponibles.</p>
            <Row style={{ justifyContent: 'flex-end' }}>
              <Button variant="ghost" onClick={() => setConfirm(null)}>Ahora no</Button>
              <Button variant="accent" onClick={() => void redeem(confirm)}>Canjear</Button>
            </Row>
          </>
        )}
      </Sheet>
    </div>
  );
}
