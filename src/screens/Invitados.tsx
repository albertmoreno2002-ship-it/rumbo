import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createGuest, deleteGuest, listGuests, resetGuestPassword, setGuestDisabled, type GuestRecord } from '../auth/guests';
import { reopenAdminOffer, useAuthState } from '../auth/session';
import { Button, Card, Chip, ErrorText, Field, Input, Row, Sheet } from '../ui/kit';
import s from './mas.module.css';

/** Panel «Invitados»: solo para el administrador. Crea perfiles con usuario y contraseña para que otra persona use Rumbo. */
export function Invitados() {
  const auth = useAuthState();
  const [guests, setGuests] = useState<GuestRecord[] | null>(null);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState<GuestRecord | null>(null);
  const [newPass, setNewPass] = useState('');
  const [del, setDel] = useState<GuestRecord | null>(null);
  const [shown, setShown] = useState<string | null>(null);

  const ready = auth.enabled && auth.role === 'admin' && !auth.anonymous;
  const refresh = useCallback(async () => {
    try { setGuests(await listGuests()); } catch (e) { setError(e instanceof Error ? e.message : String(e)); setGuests([]); }
  }, []);
  useEffect(() => { if (ready) void refresh(); }, [ready, refresh]);

  if (auth.role !== 'admin') return null;
  if (!auth.enabled) {
    return <section className={s.section}><h2>Invitados</h2><Card><p>El inicio de sesión no está activo en esta copia de Rumbo (falta la configuración de Firebase).</p></Card></section>;
  }
  if (auth.anonymous) {
    return (
      <section className={s.section}>
        <h2>Invitados</h2>
        <Card>
          <p>Para crear invitados primero necesitas tu propia cuenta de administrador. Tus datos de ahora se conservan.</p>
          <Button variant="accent" style={{ marginTop: 10 }} onClick={reopenAdminOffer}>Crear mi cuenta de administrador</Button>
        </Card>
      </section>
    );
  }

  async function run(fn: () => Promise<void>, done = '') {
    setError(''); setOk(''); setBusy(true);
    try { await fn(); if (done) setOk(done); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  async function create(e: FormEvent) {
    e.preventDefault();
    await run(async () => {
      const rec = await createGuest(user, pass);
      setOk(`Invitado creado. Pásale estos datos — Usuario: ${rec.username} · Contraseña: ${pass}`);
      setUser(''); setPass('');
    });
  }

  return (
    <section className={s.section} aria-labelledby="h-inv">
      <h2 id="h-inv">Invitados</h2>
      <Card>
        <form onSubmit={create}>
          <h3 style={{ marginBottom: 8 }}>Crear invitado</h3>
          <Field label="Usuario del invitado">{(id) => <Input id={id} value={user} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={30} onChange={(e) => setUser(e.target.value)} />}</Field>
          <Field label="Contraseña inicial">{(id) => <Input id={id} type="text" value={pass} autoComplete="off" autoCapitalize="none" onChange={(e) => setPass(e.target.value)} />}</Field>
          <Button variant="accent" type="submit" disabled={busy || !user.trim() || !pass}>Crear invitado</Button>
        </form>
        <ErrorText>{error}</ErrorText>
        {ok && <p className={s.ok} role="status" style={{ marginTop: 8 }}>{ok}</p>}
      </Card>

      <h3>Tus invitados</h3>
      {guests === null && <p className="muted">Cargando…</p>}
      {guests?.length === 0 && <p className="muted">Aún no has creado invitados. Cada uno tendrá su propio rumbo, vacío al empezar.</p>}
      {guests?.map((g) => (
        <Card key={g.uid} tight>
          <Row style={{ justifyContent: 'space-between' }}>
            <strong>{g.username}</strong>
            <Chip>{g.disabled ? 'Desactivado' : 'Activo'}</Chip>
          </Row>
          {shown === g.uid && <p className="muted" style={{ margin: '6px 0' }}>Contraseña: {g.disabled ? g.resumePassword : g.password}</p>}
          <Row style={{ marginTop: 8 }}>
            <Button size="small" onClick={() => setShown(shown === g.uid ? null : g.uid)}>{shown === g.uid ? 'Ocultar contraseña' : 'Ver contraseña'}</Button>
            <Button size="small" onClick={() => { setReset(g); setNewPass(''); setError(''); }}>Nueva contraseña</Button>
            <Button size="small" disabled={busy} onClick={() => run(async () => { await setGuestDisabled(g, !g.disabled); }, g.disabled ? `${g.username} reactivado.` : `${g.username} desactivado: ya no puede entrar.`)}>{g.disabled ? 'Reactivar' : 'Desactivar'}</Button>
            <Button size="small" variant="danger" onClick={() => setDel(g)}>Eliminar</Button>
          </Row>
        </Card>
      ))}

      <Sheet open={!!reset} onClose={() => setReset(null)} title={`Nueva contraseña para ${reset?.username ?? ''}`}>
        <form onSubmit={(e) => { e.preventDefault(); const g = reset; if (!g) return; void run(async () => { await resetGuestPassword(g, newPass); setReset(null); }, 'Contraseña cambiada. Avísale al invitado.'); }}>
          <Field label="Contraseña nueva">{(id) => <Input id={id} type="text" value={newPass} autoComplete="off" autoCapitalize="none" autoFocus onChange={(e) => setNewPass(e.target.value)} />}</Field>
          <ErrorText>{error}</ErrorText>
          <Row style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setReset(null)}>Cancelar</Button>
            <Button variant="accent" type="submit" disabled={busy || newPass.length < 6}>Guardar</Button>
          </Row>
        </form>
      </Sheet>

      <Sheet open={!!del} onClose={() => setDel(null)} title="¿Eliminar este invitado?">
        <p style={{ marginBottom: 14 }}>Se borrará la cuenta de «{del?.username}» y todos sus datos (metas, recordatorios, puntos y recompensas). Esto no se puede deshacer.</p>
        <ErrorText>{error}</ErrorText>
        <Row style={{ justifyContent: 'flex-end' }}>
          <Button variant="ghost" onClick={() => setDel(null)}>Cancelar</Button>
          <Button variant="danger" disabled={busy} onClick={() => { const g = del; if (!g) return; void run(async () => { await deleteGuest(g); setDel(null); }, `${g.username} eliminado.`); }}>Eliminar</Button>
        </Row>
      </Sheet>
    </section>
  );
}
