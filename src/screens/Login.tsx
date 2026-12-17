import { useState, type FormEvent } from 'react';
import { createAdmin, login, skipAdminOffer, useAuthState } from '../auth/session';
import { Button, Card, ErrorText, Field, Input } from '../ui/kit';
import { Lemon } from '../ui/Art';
import s from './login.module.css';

/** Pantalla de inicio de sesión («Usuario» y «Contraseña») y creación de la cuenta de administrador. */
export function Login() {
  const auth = useAuthState();
  const offer = auth.phase === 'offer-admin';
  // En la oferta (sesión de siempre con datos) se empieza creando la cuenta; en el resto, iniciando sesión.
  const [mode, setMode] = useState<'login' | 'admin'>(offer ? 'admin' : 'login');
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const creating = mode === 'admin';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (creating) await createAdmin(user, pass, repeat);
      else await login(user, pass);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={s.wrap}>
      <div className={s.box}>
        <div className={s.brand}>
          <Lemon size={64} />
          <h1>Rumbo</h1>
        </div>
        <Card>
          <form onSubmit={submit} aria-labelledby="login-title">
            <h2 id="login-title" style={{ marginBottom: 6 }}>{creating ? (offer ? 'Protege tu Rumbo con una cuenta' : 'Crear cuenta de administrador') : 'Iniciar sesión'}</h2>
            {creating && (
              <p className={s.lead} style={{ marginBottom: 12 }}>
                {offer
                  ? 'Elige un usuario y una contraseña. Todos tus datos de ahora se conservan: solo se les pone llave. Se descargará una copia de seguridad antes de empezar.'
                  : 'Será la cuenta con la que podrás crear perfiles para invitados.'}
              </p>
            )}
            <Field label="Usuario">
              {(id) => <Input id={id} value={user} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={30} onChange={(e) => setUser(e.target.value)} />}
            </Field>
            <Field label="Contraseña">
              {(id) => <Input id={id} type="password" value={pass} autoComplete={creating ? 'new-password' : 'current-password'} onChange={(e) => setPass(e.target.value)} />}
            </Field>
            {creating && (
              <Field label="Repite la contraseña">
                {(id) => <Input id={id} type="password" value={repeat} autoComplete="new-password" onChange={(e) => setRepeat(e.target.value)} />}
              </Field>
            )}
            <ErrorText>{error}</ErrorText>
            <Button variant="accent" type="submit" block disabled={busy || !user.trim() || !pass}>{busy ? 'Un momento…' : creating ? 'Crear cuenta de administrador' : 'Entrar'}</Button>
          </form>
        </Card>
        {offer && <button type="button" className={s.switch} onClick={skipAdminOffer}>Ahora no, seguir como hasta ahora</button>}
        {!offer && !creating && auth.adminExists === false && <button type="button" className={s.switch} onClick={() => { setMode('admin'); setError(''); }}>Primera vez: crear la cuenta de administrador</button>}
        {!offer && creating && <button type="button" className={s.switch} onClick={() => { setMode('login'); setError(''); }}>Ya tengo cuenta: iniciar sesión</button>}
        {offer && <button type="button" className={s.switch} onClick={() => { setMode(creating ? 'login' : 'admin'); setError(''); }}>{creating ? 'Ya tengo cuenta de administrador' : 'Crear la cuenta'}</button>}
        <p className={s.note}>Tus datos se guardan en este dispositivo y, con cuenta, también en tu nube de Rumbo.</p>
      </div>
    </main>
  );
}
