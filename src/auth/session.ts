import { useSyncExternalStore } from 'react';
import { db } from '../db/db';
import { backupFileName, downloadJson, exportBackup } from '../db/backup';
import { ADMIN_DB, DB_KEY, ROLE_ADMIN, emailToUsername, guestDbName, normalizeUsername, passwordError, roleOf, usernameError, usernameToEmail, type Role } from '../lib/account';
import { firebaseConfigured, loadFirebase } from '../sync/firebase';
import { startSync } from '../sync/sync';
import { friendlyAuthError } from './guests';

/**
 * Quién está usando la app.
 * - loading: comprobando si ya hay una sesión guardada.
 * - login: hay que iniciar sesión (usuario y contraseña).
 * - offer-admin: sesión anónima de siempre (con los datos del administrador): se ofrece crear su cuenta sin perder nada.
 * - ready: la app se puede usar.
 */
export type Phase = 'loading' | 'login' | 'offer-admin' | 'ready';

export interface AuthState {
  phase: Phase;
  /** ¿Se exige cuenta? (Firebase configurado y sin el modo «solo en este dispositivo»). */
  enabled: boolean;
  role: Role;
  uid: string | null;
  username: string;
  anonymous: boolean;
  /** null = aún no se sabe (o sin conexión). */
  adminExists: boolean | null;
}

const OFF_KEY = 'rumbo:sync:off';
const SKIP_KEY = 'rumbo:auth:skip-admin';

let state: AuthState = { phase: 'loading', enabled: false, role: 'admin', uid: null, username: '', anonymous: false, adminExists: null };
const subs = new Set<() => void>();
const set = (p: Partial<AuthState>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const useAuthState = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
export const getAuthState = () => state;

let started = false;
function startOnce() {
  if (started) return;
  started = true;
  void startSync();
}

/** Deja el perfil local listo: si la base local no es la de este usuario, se cambia y se recarga la página (una sola vez). */
function ensureProfile(role: Role, uid: string): boolean {
  const want = role === 'guest' ? guestDbName(uid) : ADMIN_DB;
  if (role === 'guest') localStorage.setItem(DB_KEY, want); else localStorage.removeItem(DB_KEY);
  if (db.name !== want) { location.reload(); return false; }
  return true;
}

async function checkAdminExists(): Promise<void> {
  try {
    const { fs } = await loadFirebase();
    const { doc, getDoc } = await import('firebase/firestore');
    const snap = await getDoc(doc(fs, 'config', 'admin'));
    set({ adminExists: snap.exists() });
  } catch {
    set({ adminExists: null });
  }
}

/** Arranca: decide qué pantalla toca. Se llama una vez al abrir la app. */
export async function initAuth(): Promise<void> {
  const enabled = firebaseConfigured && !localStorage.getItem(OFF_KEY);
  if (!enabled) {
    set({ enabled: false, phase: 'ready', role: 'admin' });
    return;
  }
  set({ enabled: true });
  try {
    const { auth } = await loadFirebase();
    await auth.authStateReady();
    const u = auth.currentUser;
    if (!u) {
      set({ phase: 'login', uid: null });
      void checkAdminExists();
      return;
    }
    if (u.isAnonymous) {
      // Sesión de siempre: es el administrador antes de tener cuenta. Sus datos están en la base «rumbo».
      if (localStorage.getItem(DB_KEY)) { localStorage.removeItem(DB_KEY); if (db.name !== ADMIN_DB) { location.reload(); return; } }
      set({ uid: u.uid, anonymous: true, role: 'admin', username: '', phase: localStorage.getItem(SKIP_KEY) ? 'ready' : 'offer-admin' });
      if (localStorage.getItem(SKIP_KEY)) startOnce();
      return;
    }
    const role = roleOf(u.displayName);
    if (!ensureProfile(role, u.uid)) return;
    set({ uid: u.uid, anonymous: false, role, username: emailToUsername(u.email), phase: 'ready' });
    startOnce();
  } catch {
    // Sin poder cargar Firebase y sin sesión: se pide iniciar sesión (necesita conexión la primera vez en este dispositivo).
    set({ phase: 'login' });
  }
}

/** Copia de seguridad automática antes de tocar la autenticación: se descarga un archivo con todos los datos. */
export async function autoBackup(): Promise<void> {
  try { downloadJson(backupFileName(), await exportBackup()); } catch { /* no impide seguir: los datos no se tocan */ }
}

export async function login(rawUser: string, password: string): Promise<void> {
  const bad = usernameError(rawUser) ?? (password ? null : 'Escribe tu contraseña.');
  if (bad) throw new Error(bad);
  try {
    const { auth } = await loadFirebase();
    const { signInWithEmailAndPassword } = await import('firebase/auth');
    const { user } = await signInWithEmailAndPassword(auth, usernameToEmail(rawUser), password);
    const role = roleOf(user.displayName);
    localStorage.removeItem(SKIP_KEY);
    if (!ensureProfile(role, user.uid)) return;
    set({ uid: user.uid, anonymous: false, role, username: emailToUsername(user.email), phase: 'ready' });
    startOnce();
  } catch (e) {
    throw new Error(friendlyAuthError(e));
  }
}

/**
 * Crea la cuenta de administrador.
 * - Si hay sesión anónima (con los datos de siempre): se VINCULA con linkWithCredential, así el uid y todos los datos se conservan.
 * - Si no, se crea una cuenta nueva.
 * Antes de tocar nada se descarga una copia de seguridad.
 */
export async function createAdmin(rawUser: string, password: string, repeat: string): Promise<void> {
  const bad = usernameError(rawUser) ?? passwordError(password) ?? (password !== repeat ? 'Las contraseñas no coinciden.' : null);
  if (bad) throw new Error(bad);
  try {
    const { auth, fs } = await loadFirebase();
    const { EmailAuthProvider, linkWithCredential, createUserWithEmailAndPassword, updateProfile } = await import('firebase/auth');
    const email = usernameToEmail(rawUser);
    const cur = auth.currentUser;
    if (cur?.isAnonymous) await autoBackup();
    const user = cur?.isAnonymous
      ? (await linkWithCredential(cur, EmailAuthProvider.credential(email, password))).user
      : (await createUserWithEmailAndPassword(auth, email, password)).user;
    await updateProfile(user, { displayName: ROLE_ADMIN });
    await user.getIdToken(true);
    try {
      // Candado: solo se puede registrar UN administrador (las reglas no dejan sobrescribirlo).
      const { doc, setDoc } = await import('firebase/firestore');
      await setDoc(doc(fs, 'config', 'admin'), { uid: user.uid, createdAt: Date.now() });
    } catch { /* ya existía un administrador: la cuenta se creó igualmente, solo como cuenta normal */ }
    localStorage.removeItem(SKIP_KEY);
    if (!ensureProfile('admin', user.uid)) return;
    set({ uid: user.uid, anonymous: false, role: 'admin', username: normalizeUsername(rawUser), phase: 'ready', adminExists: true });
    startOnce();
  } catch (e) {
    throw new Error(friendlyAuthError(e));
  }
}

/** «Ahora no»: se sigue como hasta ahora (sin cuenta). Se puede crear después desde Más → Invitados. */
export function skipAdminOffer(): void {
  localStorage.setItem(SKIP_KEY, '1');
  set({ phase: 'ready' });
  startOnce();
}

/** Vuelve a ofrecer la creación de la cuenta de administrador (desde Más). */
export function reopenAdminOffer(): void {
  localStorage.removeItem(SKIP_KEY);
  set({ phase: 'offer-admin' });
}

/** Cierra la sesión y vuelve a la pantalla de inicio. */
export async function logout(): Promise<void> {
  try {
    const { auth } = await loadFirebase();
    const { signOut } = await import('firebase/auth');
    await signOut(auth);
  } finally {
    localStorage.removeItem(DB_KEY);
    localStorage.removeItem(SKIP_KEY);
    location.reload();
  }
}
