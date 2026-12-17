import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useGoals, useHabitLogs, useHabits, useReviews, useSetting, useToday } from '../db/hooks';
import { setSetting } from '../db/repo';
import { periodLabel } from '../lib/dates';
import { DEFAULT_CLOSE_TIME } from '../lib/plan';
import type { ThemePref } from '../lib/theme';
import { habitStreaks } from '../lib/stats';
import type { Habit } from '../lib/types';
import { Button, Card, Chip, Field, Input, Row, Select } from '../ui/kit';
import { PointsHistory, PointsSummary } from '../ui/PointsChip';
import { HabitForm } from '../ui/HabitForm';
import { Icon } from '../ui/Icons';
import { Lemon } from '../ui/Art';
import { badgeSupported } from '../lib/badge';
import { permission, requestPermission, type Perm } from '../lib/notify';
import { usePending } from '../db/hooks';
import { backupFileName, downloadJson, exportBackup, importBackup, parseBackup } from '../db/backup';
import { enableSync, signInWithGoogle, signOutUser, syncNow, useSyncState } from '../sync/sync';
import { ErrorText } from '../ui/kit';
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
        {perm === 'default' && <Button variant="accent" style={{ marginTop: 10 }} onClick={async () => setPerm(await requestPermission())}><Icon name="bell" size={18} /> Activar notificaciones</Button>}
        {perm !== 'granted' && <p className="muted" style={{ marginTop: 8, fontSize: '0.85rem' }}>Sin permiso, los recordatorios te aparecen como aviso dentro de la app y en la lista de «Hoy».</p>}
        <p style={{ marginTop: 10 }}><strong>Insignia del icono:</strong> {badgeSupported() ? `activa (${pending} ahora)` : `no disponible en este dispositivo; el contador (${pending}) se ve en la pestaña «Hoy»`}</p>
        <p className="muted" style={{ marginTop: 8, fontSize: '0.8rem' }}>En iPhone, las notificaciones y la insignia solo funcionan con la app instalada en la pantalla de inicio, y los avisos llegan mientras la app está abierta o en memoria.</p>
      </Card>
    </section>
  );
}

function Ajustes() {
  const theme = useSetting<ThemePref>('theme', 'light');
  const closeTime = useSetting('closeTime', DEFAULT_CLOSE_TIME);
  const mainGoalId = useSetting<string | null>('mainGoalId', null);
  const goals = useGoals().filter((g) => g.horizon === 'year');
  return (
    <section className={s.section}>
      <h2>Ajustes</h2>
      <Card>
        <Field label="Tema">
          {() => (
            <Row>
              {([['light', 'Claro'], ['dark', 'Oscuro'], ['auto', 'Automático']] as const).map(([k, l]) => (
                <Chip key={k} on={theme === k} onClick={() => void setSetting('theme', k)}>{l}</Chip>
              ))}
            </Row>
          )}
        </Field>
        <Field label="Hora del cierre de la noche">
          {(id) => <Input id={id} type="time" value={closeTime} onChange={(e) => e.target.value && void setSetting('closeTime', e.target.value)} />}
        </Field>
        <Field label="Meta principal (su «por qué» abre tu mañana)">
          {(id) => (
            <Select id={id} value={mainGoalId ?? ''} onChange={(e) => void setSetting('mainGoalId', e.target.value || null)}>
              <option value="">Automática (la primera del año)</option>
              {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
            </Select>
          )}
        </Field>
      </Card>
    </section>
  );
}

function Repasos() {
  const reviews = useReviews().sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6);
  return (
    <section className={s.section}>
      <h2>Repasos</h2>
      <div className={s.btns}>
        <Link to="/repaso/semana"><Button size="small">Repaso semanal</Button></Link>
        <Link to="/repaso/mes"><Button size="small">Repaso mensual</Button></Link>
      </div>
      {reviews.length > 0 && (
        <Card tight>
          {reviews.map((r) => (
            <Link key={r.id} to={`/repaso/${r.kind === 'week' ? 'semana' : 'mes'}?p=${r.period}`} className={s.habit}>
              <Icon name="recount" size={18} />
              <span className={s.hName}>{r.kind === 'week' ? 'Semanal' : 'Mensual'} · {periodLabel(r.kind, r.period)}</span>
              <Icon name="right" size={16} />
            </Link>
          ))}
        </Card>
      )}
    </section>
  );
}

const STATUS_TEXT = {
  unconfigured: 'Sin configurar', off: 'Apagada', connecting: 'Conectando…', synced: 'Sincronizado', syncing: 'Sincronizando…', offline: 'Sin conexión (se subirá al volver)', error: 'Error',
} as const;

function Nube() {
  const st = useSyncState();
  const [msg, setMsg] = useState('');
  const run = async (fn: () => Promise<void>) => {
    setMsg('');
    try { await fn(); } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
  };
  return (
    <section className={s.section}>
      <h2>Nube (Firebase)</h2>
      <Card>
        <p><strong>Estado:</strong> {STATUS_TEXT[st.status]}{st.lastSync ? ` · ${new Date(st.lastSync).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}` : ''}</p>
        {st.user && <p className="muted">{st.user.anonymous ? 'Sesión anónima (sin correo)' : `Cuenta: ${st.user.email ?? 'Google'}`}</p>}
        {st.status === 'unconfigured' && <p className="muted" style={{ marginTop: 6 }}>Faltan las variables VITE_FIREBASE_* (mira el README). Mientras tanto, todo se guarda en este dispositivo.</p>}
        <div className={s.btns} style={{ marginTop: 10 }}>
          {st.status === 'off' && <Button variant="accent" size="small" onClick={() => run(enableSync)}>Activar sincronización</Button>}
          {st.user && st.user.anonymous && <Button size="small" onClick={() => run(signInWithGoogle)}>Entrar con Google</Button>}
          {st.user && <Button size="small" onClick={() => run(syncNow)}>Sincronizar ya</Button>}
          {st.user && <Button size="small" variant="ghost" onClick={() => run(signOutUser)}>Apagar y salir</Button>}
        </div>
        <ErrorText>{msg || st.error}</ErrorText>
      </Card>
    </section>
  );
}

function Copia() {
  const [msg, setMsg] = useState('');
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  async function onFile(file: File | undefined) {
    if (!file) return;
    try {
      const backup = parseBackup(await file.text());
      if (mode === 'replace' && !confirm('Esto BORRA lo que hay en este dispositivo y deja solo la copia. ¿Continuar?')) return;
      const { imported } = await importBackup(backup, mode);
      setMsg(`Importados ${imported} registros.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <section className={s.section}>
      <h2>Copia de seguridad</h2>
      <Card>
        <Button block onClick={async () => { downloadJson(backupFileName(), await exportBackup()); setMsg('Copia descargada.'); }}><Icon name="download" size={18} /> Exportar JSON</Button>
        <Row style={{ margin: '12px 0 8px' }}>
          <Chip on={mode === 'merge'} onClick={() => setMode('merge')}>Fusionar</Chip>
          <Chip on={mode === 'replace'} onClick={() => setMode('replace')}>Reemplazar todo</Chip>
        </Row>
        <label className={s.file}>
          <Icon name="upload" size={18} /> Importar JSON
          <input type="file" accept="application/json,.json" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {msg && <p style={{ marginTop: 8 }}>{msg}</p>}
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

      <Repasos />

      <Ajustes />

      <Avisos />

      <Nube />

      <Copia />

      <PointsHistory open={history} onClose={() => setHistory(false)} />
      <HabitForm open={form.open} onClose={() => setForm({ open: false })} initial={form.initial} kind={form.kind} />
    </div>
  );
}
