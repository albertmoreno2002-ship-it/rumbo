import { useMemo, useState } from 'react';
import { useHabitLogs, useHabits, useToday } from '../db/hooks';
import { habitStreaks } from '../lib/stats';
import type { Habit } from '../lib/types';
import { Button, Card } from '../ui/kit';
import { PointsHistory, PointsSummary } from '../ui/PointsChip';
import { HabitForm } from '../ui/HabitForm';
import { Icon } from '../ui/Icons';
import { Lemon } from '../ui/Art';
import { badgeSupported } from '../lib/badge';
import { permission, requestPermission, type Perm } from '../lib/notify';
import { usePending } from '../db/hooks';
import s from './yo.module.css';

function Avisos() {
  const [perm, setPerm] = useState<Perm>(permission());
  const pending = usePending();
  const label = { granted: 'Activadas', denied: 'Bloqueadas en el navegador', default: 'Sin activar', unsupported: 'No disponibles aquí' }[perm];
  return (
    <section className={s.section}>
      <h2>Avisos e insignia</h2>
      <Card>
        <p><strong>Notificaciones:</strong> {label}</p>
        {perm === 'default' && <Button variant="pink" style={{ marginTop: 10 }} onClick={async () => setPerm(await requestPermission())}><Icon name="bell" size={18} /> Activar notificaciones</Button>}
        {perm !== 'granted' && <p className="muted" style={{ marginTop: 8, fontSize: '0.85rem' }}>Sin permiso, los recordatorios te aparecen como aviso dentro de la app y en la lista de «Hoy».</p>}
        <p style={{ marginTop: 10 }}><strong>Insignia del icono:</strong> {badgeSupported() ? `activa (${pending} ahora)` : `no disponible en este dispositivo; el contador (${pending}) se ve en la pestaña «Hoy»`}</p>
        <p className="muted" style={{ marginTop: 8, fontSize: '0.8rem' }}>En iPhone, las notificaciones y la insignia solo funcionan con la app instalada en la pantalla de inicio, y los avisos llegan mientras la app está abierta o en memoria.</p>
      </Card>
    </section>
  );
}

export function Yo() {
  const habits = useHabits();
  const logs = useHabitLogs();
  const today = useToday();
  const streaks = useMemo(() => habitStreaks(habits, logs, today), [habits, logs, today]);
  const [history, setHistory] = useState(false);
  const [form, setForm] = useState<{ open: boolean; initial?: Habit; kind?: 'daily' | 'weekly' }>({ open: false });

  return (
    <div className={s.page}>
      <header className={s.top}>
        <h1>Yo</h1>
        <Lemon size={90} />
      </header>

      <Card>
        <PointsSummary />
        <Button block style={{ marginTop: 12 }} onClick={() => setHistory(true)}><Icon name="clock" size={18} /> Ver historial de puntos</Button>
      </Card>

      <section className={s.section}>
        <h2>Rachas</h2>
        <Card tight>
          {habits.map((h) => (
            <button key={h.id} type="button" className={s.habit} onClick={() => setForm({ open: true, initial: h })} aria-label={`Editar ${h.name}`}>
              <Icon name={h.icon} size={20} />
              <span className={s.hName}>{h.name}<small>{h.kind === 'weekly' ? ` · ${h.target}×/semana` : ' · diario'} · +{h.points}</small></span>
              <span className={s.hStreak}><Icon name="flame" size={16} /> {streaks.get(h.id)?.current ?? 0}<small> / mejor {streaks.get(h.id)?.best ?? 0}</small></span>
            </button>
          ))}
        </Card>
        <div className={s.btns}>
          <Button size="small" onClick={() => setForm({ open: true, kind: 'daily' })}><Icon name="plus" size={16} /> Hábito diario</Button>
          <Button size="small" onClick={() => setForm({ open: true, kind: 'weekly' })}><Icon name="plus" size={16} /> Meta semanal</Button>
        </div>
      </section>

      <Avisos />

      <PointsHistory open={history} onClose={() => setHistory(false)} />
      <HabitForm open={form.open} onClose={() => setForm({ open: false })} initial={form.initial} kind={form.kind} />
    </div>
  );
}
