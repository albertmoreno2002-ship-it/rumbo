import { useMemo, useState, type ComponentType } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useGoals, useHabitLogs, useHabits, useReviews, useSetting, useToday } from '../db/hooks';
import { setSetting } from '../db/repo';
import { periodLabel } from '../lib/dates';
import { DEFAULT_CLOSE_TIME } from '../lib/plan';
import type { ThemePref } from '../lib/theme';
import { habitStreaks } from '../lib/stats';
import type { Habit } from '../lib/types';
import { Button, Card, Chip, Field, Row, Select, TimeSelect24 } from '../ui/kit';
import { PointsHistory, PointsSummary } from '../ui/PointsChip';
import { pointRules } from '../lib/rules';
import { HabitForm } from '../ui/HabitForm';
import { Icon } from '../ui/Icons';
import { Lemon } from '../ui/Art';
import { badgeSupported } from '../lib/badge';
import { INSTALL_HINT, installNeeded, permission, requestPermission, type Perm } from '../lib/notify';
import { usePending } from '../db/hooks';
import { backupFileName, downloadJson, exportBackup, importBackup, parseBackup } from '../db/backup';
import { enableSync, signInWithGoogle, signOutUser, syncNow, useSyncState } from '../sync/sync';
import { ErrorText } from '../ui/kit';
import { emailToUsername } from '../lib/account';
import { Invitados } from './Invitados';
import { logout, useAuthState } from '../auth/session';
import s from './mas.module.css';

function Avisos() {
  const [perm, setPerm] = useState<Perm>(permission());
  const [hint, setHint] = useState('');
  const install = installNeeded();
  const pending = usePending();
  const label = { granted: 'Activadas', denied: 'Bloqueadas en el navegador', default: 'Sin activar', unsupported: 'No disponibles aquí' }[perm];
  return (
    <section className={s.section}>
      <h2>Avisos e insignia</h2>
      <Card>
        <p><strong>Notificaciones:</strong> {label}</p>
        {(perm === 'default' || (install && perm !== 'granted')) && (
          <Button variant="accent" style={{ marginTop: 10 }} onClick={async () => { if (install) setHint(INSTALL_HINT); else setPerm(await requestPermission()); }}><Icon name="bell" size={18} /> Activar notificaciones</Button>
        )}
        {hint && <p role="status" style={{ marginTop: 8, fontWeight: 700 }}>{hint}</p>}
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
          {(id) => <TimeSelect24 id={id} label="Hora del cierre" value={closeTime} onChange={(v) => void setSetting('closeTime', v)} />}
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
        <Link to="/repaso/anio"><Button size="small">Repaso anual</Button></Link>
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
        {st.user && <p className="muted">{st.user.anonymous ? 'Sesión anónima (sin cuenta de usuario)' : `Cuenta: ${emailToUsername(st.user.email) || 'Google'}`}</p>}
        {st.status === 'unconfigured' && <p className="muted" style={{ marginTop: 6 }}>Faltan las variables VITE_FIREBASE_* (mira el README). Mientras tanto, todo se guarda en este dispositivo.</p>}
        <div className={s.btns} style={{ marginTop: 10 }}>
          {st.status === 'off' && <Button variant="accent" size="small" onClick={() => run(enableSync)}>Activar sincronización</Button>}
          {st.user && st.user.anonymous && <Button size="small" onClick={() => run(signInWithGoogle)}>Entrar con Google</Button>}
          {st.user && <Button size="small" onClick={() => run(syncNow)}>Sincronizar ya</Button>}
          {st.user && st.user.anonymous && <Button size="small" variant="ghost" onClick={() => run(signOutUser)}>Apagar y salir</Button>}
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
          <input type="file" aria-label="Elegir el archivo de copia de seguridad (JSON)" accept="application/json,.json" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {msg && <p style={{ marginTop: 8 }}>{msg}</p>}
      </Card>
    </section>
  );
}

function Habitos() {
  const habits = useHabits();
  const logs = useHabitLogs();
  const today = useToday();
  const streaks = useMemo(() => habitStreaks(habits, logs, today), [habits, logs, today]);
  const [form, setForm] = useState<{ open: boolean; initial?: Habit; kind?: 'daily' | 'weekly' }>({ open: false });
  return (
    <section className={s.section}>
      <h2>Hábitos y rachas</h2>
      <Card tight>
        {habits.map((h) => (
          <button key={h.id} type="button" className={s.habit} onClick={() => setForm({ open: true, initial: h })} aria-label={`Editar ${h.name}`}>
            <Icon name={h.icon} size={20} />
            <span className={s.hName}>{h.name}<small>{h.kind === 'weekly' ? ` · ${h.target} veces por semana` : ' · diario'} · +{h.points}</small></span>
            <span className={s.hStreak} aria-label={`Racha actual ${streaks.get(h.id)?.current ?? 0}, mejor ${streaks.get(h.id)?.best ?? 0}`}><Icon name="flame" size={16} /> {streaks.get(h.id)?.current ?? 0}<small> · mejor {streaks.get(h.id)?.best ?? 0}</small></span>
          </button>
        ))}
      </Card>
      <div className={s.btns}>
        <Button size="small" onClick={() => setForm({ open: true, kind: 'daily' })}><Icon name="plus" size={16} /> Hábito diario</Button>
        <Button size="small" onClick={() => setForm({ open: true, kind: 'weekly' })}><Icon name="plus" size={16} /> Meta semanal</Button>
      </div>
      <HabitForm open={form.open} onClose={() => setForm({ open: false })} initial={form.initial} kind={form.kind} />
    </section>
  );
}

function AjustesYAvisos() { return <><Ajustes /><Avisos /></>; }

type Section = { id: string; title: string; desc: string; icon: string; view: ComponentType };
const SECTIONS: Section[] = [
  { id: 'habitos', title: 'Hábitos y rachas', desc: 'Edita tus hábitos y mira tus rachas', icon: 'flame', view: Habitos },
  { id: 'repasos', title: 'Repasos', desc: 'Mira cómo fue tu semana o tu mes', icon: 'list', view: Repasos },
  { id: 'ajustes', title: 'Ajustes', desc: 'Tema, hora del cierre, meta principal y avisos', icon: 'cog', view: AjustesYAvisos },
  { id: 'nube', title: 'Nube', desc: 'Sincroniza tus datos entre dispositivos', icon: 'cloud', view: Nube },
  { id: 'copia', title: 'Copia de seguridad', desc: 'Guarda o recupera tus datos en un archivo', icon: 'download', view: Copia },
  { id: 'invitados', title: 'Invitados', desc: 'Crea perfiles con usuario y contraseña para otras personas', icon: 'me', view: Invitados },
];

/** Qué secciones ve cada perfil: el invitado no ve ni la nube del administrador ni el panel de invitados. */
const visibleSections = (role: 'admin' | 'guest', enabled: boolean) =>
  SECTIONS.filter((x) => (role === 'admin' || (x.id !== 'nube' && x.id !== 'invitados')) && (x.id !== 'invitados' || enabled));

function Cuenta() {
  const a = useAuthState();
  if (!a.enabled || (a.anonymous && !a.username)) return null;
  return (
    <Card tight>
      <Row style={{ justifyContent: 'space-between' }}>
        <p><strong>Sesión:</strong> {a.username} · {a.role === 'admin' ? 'Administrador' : 'Invitado'}</p>
        <Button size="small" variant="ghost" onClick={() => void logout()}>Cerrar sesión</Button>
      </Row>
    </Card>
  );
}

function MenuLink({ to, icon, title, desc, onClick }: { to?: string; icon: string; title: string; desc: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className={s.menuIco}><Icon name={icon} size={22} /></span>
      <span className={s.menuText}><strong>{title}</strong><small>{desc}</small></span>
      <Icon name="right" size={18} />
    </>
  );
  return to ? <Link to={to} className={s.menu}>{inner}</Link> : <button type="button" className={s.menu} onClick={onClick}>{inner}</button>;
}

/** «Más»: todo lo que no es el plan de hoy, a un toque. */
export function Mas() {
  const { section } = useParams();
  const [history, setHistory] = useState(false);
  const auth = useAuthState();
  const sections = visibleSections(auth.role, auth.enabled);
  if (section) {
    const sec = sections.find((x) => x.id === section);
    if (!sec) return <Navigate to="/mas" replace />;
    const View = sec.view;
    return (
      <div className={s.page}>
        <Link to="/mas" className={s.back}><Icon name="left" size={16} /> Más</Link>
        <View />
      </div>
    );
  }
  return (
    <div className={s.page}>
      <header className={s.top}>
        <h1>Más</h1>
        <Lemon size={90} />
      </header>

      <Cuenta />

      <Card>
        <PointsSummary />
      </Card>

      <nav className={s.menuList} aria-label="Más opciones">
        <MenuLink to="/recuento" icon="recount" title="¿Por qué no lo hice?" desc="Recuento de lo que no salió, sin juicio" />
        <MenuLink to="/recompensas" icon="gift" title="Recompensas" desc="Canjea tus puntos por premios que eliges tú" />
        <MenuLink to="/ayuda" icon="help" title="Ayuda" desc="Cómo funciona Rumbo, en 4 pasos" />
        <MenuLink icon="clock" title="Historial de puntos" desc="Cómo has ido sumando" onClick={() => setHistory(true)} />
        {sections.map((x) => <MenuLink key={x.id} to={`/mas/${x.id}`} icon={x.icon} title={x.title} desc={x.desc} />)}
      </nav>

      <section className={s.section} aria-labelledby="h-reglas">
        <h2 id="h-reglas">Cómo ganas puntos</h2>
        <Card tight>
          <dl className={s.rules}>
            {pointRules().map((r) => (
              <div key={r.title}><dt>{r.title}</dt><dd>{r.text}</dd></div>
            ))}
          </dl>
        </Card>
      </section>

      <PointsHistory open={history} onClose={() => setHistory(false)} />
    </div>
  );
}
