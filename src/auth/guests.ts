// Gestión de invitados por el administrador, sin Cloud Functions (todo gratis, solo Firebase Auth + Firestore).
//
// Cómo funciona (y por qué):
// • Crear: una SEGUNDA instancia de Firebase crea la cuenta; así la sesión del administrador no se cierra.
// • El administrador guarda la ficha de cada invitado en SU propio árbol: users/{uidAdmin}/guests/{uidInvitado}.
//   Esa ficha incluye la contraseña actual, porque sin Admin SDK (que exige un servidor) es la única forma de que el
//   administrador pueda luego restablecerla, desactivar o eliminar la cuenta: iniciando sesión como el invitado en
//   la segunda instancia. Solo el administrador puede leerla (reglas: cada uno solo lee lo suyo).
// • Desactivar: se cambia la contraseña de la cuenta por una aleatoria que nadie conoce (el administrador guarda la
//   original para poder reactivarla). Las sesiones ya abiertas caducan en menos de una hora.
// • Eliminar: se borran sus datos de Firestore y su cuenta.
import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { SYNC_TABLES } from '../db/db';
import { ROLE_GUEST, passwordError, randomPassword, usernameError, usernameToEmail, normalizeUsername } from '../lib/account';
import { loadFirebase, loadSecondary, type FirebaseServices } from '../sync/firebase';

export interface GuestRecord {
  uid: string;
  username: string;
  /** Contraseña que tiene ahora la cuenta en Firebase Auth (si está desactivada, es una aleatoria). */
  password: string;
  disabled: boolean;
  /** Mientras está desactivada: la contraseña real, para poder reactivarla. */
  resumePassword: string | null;
  createdAt: number;
  updatedAt: number;
}

export type Secondary = () => Promise<FirebaseServices>;
const defaultSecondary: Secondary = loadSecondary;

/** Traduce los errores de Firebase a mensajes claros en español. */
export function friendlyAuthError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  const map: Record<string, string> = {
    'auth/email-already-in-use': 'Ese usuario ya existe. Elige otro nombre.',
    'auth/weak-password': 'La contraseña es demasiado débil (mínimo 6 caracteres).',
    'auth/invalid-credential': 'Usuario o contraseña incorrectos.',
    'auth/wrong-password': 'Usuario o contraseña incorrectos.',
    'auth/user-not-found': 'Usuario o contraseña incorrectos.',
    'auth/invalid-email': 'El usuario no es válido.',
    'auth/user-disabled': 'Esta cuenta está desactivada.',
    'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos y vuelve a probar.',
    'auth/network-request-failed': 'Sin conexión. Conéctate a internet para esto.',
    'auth/operation-not-allowed': 'Falta activar «Correo y contraseña» en Firebase (Authentication → Método de acceso).',
    'auth/requires-recent-login': 'Vuelve a iniciar sesión para hacer este cambio.',
    'auth/credential-already-in-use': 'Esa cuenta ya existe.',
    'permission-denied': 'Firebase no te deja hacer esto (revisa las reglas de Firestore).',
  };
  if (map[code]) return map[code];
  return e instanceof Error ? e.message : String(e);
}

const ownerUid = (auth: Auth) => {
  const u = auth.currentUser;
  if (!u || u.isAnonymous) throw new Error('Primero crea tu cuenta de administrador.');
  return u.uid;
};

async function guestsCol(fs: Firestore, adminUid: string) {
  const { collection } = await import('firebase/firestore');
  return collection(fs, 'users', adminUid, 'guests');
}

export async function listGuests(primary?: FirebaseServices): Promise<GuestRecord[]> {
  const p = primary ?? (await loadFirebase());
  const { getDocs } = await import('firebase/firestore');
  const snap = await getDocs(await guestsCol(p.fs, ownerUid(p.auth)));
  return snap.docs.map((d) => d.data() as GuestRecord).sort((a, b) => a.createdAt - b.createdAt);
}

async function saveRecord(p: FirebaseServices, rec: GuestRecord) {
  const { doc, setDoc } = await import('firebase/firestore');
  await setDoc(doc(await guestsCol(p.fs, ownerUid(p.auth)), rec.uid), rec);
}

/** Inicia sesión como el invitado en la segunda instancia; hay que llamar a `done()` al acabar. */
async function asGuest(sec: Secondary, username: string, password: string) {
  const s = await sec();
  const { signInWithEmailAndPassword, signOut } = await import('firebase/auth');
  const cred = await signInWithEmailAndPassword(s.auth, usernameToEmail(username), password);
  return { ...s, user: cred.user, done: () => signOut(s.auth).catch(() => undefined) };
}

export async function createGuest(username: string, password: string, deps: { primary?: FirebaseServices; secondary?: Secondary } = {}): Promise<GuestRecord> {
  const bad = usernameError(username) ?? passwordError(password);
  if (bad) throw new Error(bad);
  const primary = deps.primary ?? (await loadFirebase());
  ownerUid(primary.auth);
  const s = await (deps.secondary ?? defaultSecondary)();
  const { createUserWithEmailAndPassword, updateProfile, signOut } = await import('firebase/auth');
  const name = normalizeUsername(username);
  try {
    const cred = await createUserWithEmailAndPassword(s.auth, usernameToEmail(name), password);
    await updateProfile(cred.user, { displayName: ROLE_GUEST });
    const t = Date.now();
    const rec: GuestRecord = { uid: cred.user.uid, username: name, password, disabled: false, resumePassword: null, createdAt: t, updatedAt: t };
    await saveRecord(primary, rec);
    return rec;
  } catch (e) {
    throw new Error(friendlyAuthError(e));
  } finally {
    await signOut(s.auth).catch(() => undefined);
  }
}

/** El administrador define una contraseña nueva para el invitado. */
export async function resetGuestPassword(rec: GuestRecord, newPassword: string, deps: { primary?: FirebaseServices; secondary?: Secondary } = {}): Promise<GuestRecord> {
  const bad = passwordError(newPassword);
  if (bad) throw new Error(bad);
  const primary = deps.primary ?? (await loadFirebase());
  // Desactivada: la cuenta se queda bloqueada; la contraseña nueva es la que tendrá al reactivarla.
  if (rec.disabled) {
    const next = { ...rec, resumePassword: newPassword, updatedAt: Date.now() };
    await saveRecord(primary, next).catch((e) => { throw new Error(friendlyAuthError(e)); });
    return next;
  }
  const { updatePassword } = await import('firebase/auth');
  const g = await asGuest(deps.secondary ?? defaultSecondary, rec.username, rec.password).catch((e) => { throw new Error(friendlyAuthError(e)); });
  try {
    await updatePassword(g.user, newPassword);
    const next: GuestRecord = { ...rec, password: newPassword, updatedAt: Date.now() };
    await saveRecord(primary, next);
    return next;
  } catch (e) {
    throw new Error(friendlyAuthError(e));
  } finally {
    await g.done();
  }
}

export async function setGuestDisabled(rec: GuestRecord, disabled: boolean, deps: { primary?: FirebaseServices; secondary?: Secondary } = {}): Promise<GuestRecord> {
  if (rec.disabled === disabled) return rec;
  const primary = deps.primary ?? (await loadFirebase());
  const { updatePassword } = await import('firebase/auth');
  const g = await asGuest(deps.secondary ?? defaultSecondary, rec.username, rec.password).catch((e) => { throw new Error(friendlyAuthError(e)); });
  try {
    let next: GuestRecord;
    if (disabled) {
      const lock = randomPassword();
      await updatePassword(g.user, lock);
      next = { ...rec, disabled: true, password: lock, resumePassword: rec.password, updatedAt: Date.now() };
    } else {
      const back = rec.resumePassword;
      if (!back) throw new Error('No tengo la contraseña original: restablece una contraseña nueva.');
      await updatePassword(g.user, back);
      next = { ...rec, disabled: false, password: back, resumePassword: null, updatedAt: Date.now() };
    }
    await saveRecord(primary, next);
    return next;
  } catch (e) {
    throw new Error(friendlyAuthError(e));
  } finally {
    await g.done();
  }
}

/** Borra los datos del invitado en Firestore, su cuenta y su ficha. */
export async function deleteGuest(rec: GuestRecord, deps: { primary?: FirebaseServices; secondary?: Secondary } = {}): Promise<void> {
  const primary = deps.primary ?? (await loadFirebase());
  const { collection, getDocs, writeBatch, doc, deleteDoc } = await import('firebase/firestore');
  const { deleteUser } = await import('firebase/auth');
  const g = await asGuest(deps.secondary ?? defaultSecondary, rec.username, rec.password).catch((e) => { throw new Error(friendlyAuthError(e)); });
  try {
    for (const t of SYNC_TABLES) {
      const snap = await getDocs(collection(g.fs, 'users', rec.uid, t));
      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = writeBatch(g.fs);
        snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
    await deleteUser(g.user);
    await deleteDoc(doc(await guestsCol(primary.fs, ownerUid(primary.auth)), rec.uid));
  } catch (e) {
    throw new Error(friendlyAuthError(e));
  } finally {
    await g.done();
  }
}
