import { useSyncExternalStore } from 'react';
import type { Table } from 'dexie';
import { db, onLocalChange, SYNC_TABLES, keyOf, type SyncTable } from '../db/db';
import { firebaseConfigured, loadFirebase } from './firebase';

/**
 * Sincronización offline-first: Dexie (IndexedDB) es la fuente de verdad y manda siempre.
 * - Subida: los registros con updatedAt mayor que la última subida van a users/{uid}/{tabla}/{id}.
 * - Bajada: listeners de Firestore (onSnapshot) traen cambios; gana el updatedAt más reciente.
 * - Los borrados son lógicos (deleted: true) para que también viajen.
 */
export type SyncStatus = 'unconfigured' | 'off' | 'connecting' | 'synced' | 'syncing' | 'offline' | 'error';
export interface SyncState {
  status: SyncStatus;
  user: { uid: string; anonymous: boolean; email: string | null } | null;
  lastSync: number | null;
  error: string | null;
}

let state: SyncState = { status: firebaseConfigured ? 'off' : 'unconfigured', user: null, lastSync: null, error: null };
const subs = new Set<() => void>();
const set = (p: Partial<SyncState>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const useSyncState = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);

const OFF_KEY = 'rumbo:sync:off';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tbl = (t: SyncTable) => (db as any)[t] as Table<Record<string, any>, string>;
const isLocal = (t: SyncTable, r: Record<string, unknown>) => t === 'settings' && String(r.key).startsWith('local:');
const lsGet = (k: string) => Number(localStorage.getItem(k) ?? 0);

let stop: Array<() => void> = [];
let uid: string | null = null;
let pushTimer: ReturnType<typeof setTimeout> | undefined;
let pushing = false;
let again = false;

async function push() {
  if (!uid) return;
  if (!navigator.onLine) return set({ status: 'offline' });
  if (pushing) { again = true; return; }
  pushing = true;
  try {
    set({ status: 'syncing' });
    const { fs } = await loadFirebase();
    const { collection, doc, writeBatch } = await import('firebase/firestore');
    for (const t of SYNC_TABLES) {
      const k = `rumbo:sync:${uid}:${t}:pushed`;
      const since = lsGet(k);
      const rows = (await tbl(t).where('updatedAt').above(since).toArray()).filter((r) => !isLocal(t, r));
      for (let i = 0; i < rows.length; i += 400) {
        const batch = writeBatch(fs);
        const slice = rows.slice(i, i + 400);
        for (const r of slice) {
          // JSON elimina los `undefined`, que Firestore no admite.
          batch.set(doc(collection(fs, 'users', uid, t), keyOf(t, r)), JSON.parse(JSON.stringify(r)));
        }
        await batch.commit();
        localStorage.setItem(k, String(Math.max(...slice.map((r) => Number(r.updatedAt)), lsGet(k))));
      }
    }
    set({ status: 'synced', lastSync: Date.now(), error: null });
  } catch (e) {
    set({ status: navigator.onLine ? 'error' : 'offline', error: e instanceof Error ? e.message : String(e) });
  } finally {
    pushing = false;
    if (again) { again = false; schedulePush(500); }
  }
}

function schedulePush(ms = 1500) {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void push(), ms);
}

async function attach(userId: string) {
  const { fs } = await loadFirebase();
  const { collection, onSnapshot, query, where } = await import('firebase/firestore');
  uid = userId;
  for (const t of SYNC_TABLES) {
    const k = `rumbo:sync:${userId}:${t}:pulled`;
    const q = query(collection(fs, 'users', userId, t), where('updatedAt', '>', lsGet(k)));
    stop.push(
      onSnapshot(
        q,
        async (snap) => {
          let max = lsGet(k);
          for (const ch of snap.docChanges()) {
            if (ch.type === 'removed') continue;
            const remote = ch.doc.data() as Record<string, unknown>;
            if (isLocal(t, remote)) continue;
            const cur = await tbl(t).get(ch.doc.id);
            if (!cur || Number(remote.updatedAt) > Number(cur.updatedAt ?? 0)) await tbl(t).put(remote);
            max = Math.max(max, Number(remote.updatedAt));
          }
          localStorage.setItem(k, String(max));
          set({ status: 'synced', lastSync: Date.now() });
        },
        (err) => set({ status: 'error', error: err.message }),
      ),
    );
  }
  stop.push(onLocalChange(() => schedulePush()));
  const online = () => schedulePush(300);
  window.addEventListener('online', online);
  stop.push(() => window.removeEventListener('online', online));
  schedulePush(300);
}

function detach() {
  stop.forEach((f) => f());
  stop = [];
  uid = null;
}

/** Arranca la nube: sesión anónima automática (salvo que el usuario la haya apagado). */
export async function startSync(): Promise<void> {
  if (!firebaseConfigured) return;
  if (localStorage.getItem(OFF_KEY)) return set({ status: 'off' });
  set({ status: 'connecting' });
  try {
    const { auth } = await loadFirebase();
    const { onAuthStateChanged } = await import('firebase/auth');
    onAuthStateChanged(auth, async (u) => {
      detach();
      if (!u) {
        // Sin sesión no se sincroniza nada: la pantalla de inicio de sesión (auth/session.ts) pide usuario y contraseña.
        set({ user: null, status: 'off' });
        return;
      }
      set({ user: { uid: u.uid, anonymous: u.isAnonymous, email: u.email }, status: 'syncing' });
      await attach(u.uid);
    });
  } catch (e) {
    set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
  }
}

export async function enableSync() {
  localStorage.removeItem(OFF_KEY);
  await startSync();
}

export async function syncNow() { await push(); }

/** Entra con Google. Si ya había sesión anónima, se vincula para conservar los datos de la nube. */
export async function signInWithGoogle(): Promise<void> {
  const { auth } = await loadFirebase();
  const { GoogleAuthProvider, linkWithPopup, signInWithPopup, signInWithCredential } = await import('firebase/auth');
  const provider = new GoogleAuthProvider();
  try {
    const cur = auth.currentUser;
    const res = cur?.isAnonymous ? await linkWithPopup(cur, provider) : await signInWithPopup(auth, provider);
    set({ user: { uid: res.user.uid, anonymous: res.user.isAnonymous, email: res.user.email } });
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'auth/credential-already-in-use') {
      // Esa cuenta de Google ya existe: se entra con ella y los datos locales se fusionan al subir.
      const cred = GoogleAuthProvider.credentialFromError(e as never);
      if (cred) { await signInWithCredential(auth, cred); return; }
    }
    throw e;
  }
}

export async function signOutUser() {
  const { auth } = await loadFirebase();
  const { signOut } = await import('firebase/auth');
  localStorage.setItem(OFF_KEY, '1');
  await signOut(auth);
  detach();
  set({ user: null, status: 'off' });
}
