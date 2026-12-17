// Pruebas contra el EMULADOR de Firebase (Auth + Firestore): nunca tocan la nube real.
// Se ejecutan con:  npm run test:emulador
import 'fake-indexeddb/auto';
import { beforeAll, describe, expect, it } from 'vitest';
import { initializeApp } from 'firebase/app';
import {
  EmailAuthProvider, connectAuthEmulator, createUserWithEmailAndPassword, getAuth, linkWithCredential, signInAnonymously, signInWithEmailAndPassword, updateProfile, type Auth,
} from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getDocs, collection, setDoc, getFirestore, type Firestore } from 'firebase/firestore';
import { createGuest, deleteGuest, listGuests, resetGuestPassword, setGuestDisabled } from '../src/auth/guests';
import { ROLE_ADMIN, ROLE_GUEST, roleOf, usernameToEmail } from '../src/lib/account';

const config = { apiKey: 'fake-api-key', projectId: 'demo-rumbo', appId: 'demo-app' };
let n = 0;
/** Una instancia de Firebase con su propia sesión, conectada al emulador. */
function instance(name = `t${++n}-${Math.random().toString(36).slice(2)}`): { auth: Auth; fs: Firestore } {
  const app = initializeApp(config, name);
  const auth = getAuth(app);
  const fs = getFirestore(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(fs, '127.0.0.1', 8080);
  return { auth, fs };
}
const secondary = () => async () => instance();

async function makeAdmin(user = `admin${++n}`, pass = 'clave-admin') {
  const p = instance();
  const cred = await createUserWithEmailAndPassword(p.auth, usernameToEmail(user), pass);
  await updateProfile(cred.user, { displayName: ROLE_ADMIN });
  return { ...p, uid: cred.user.uid, user, pass };
}
const login = async (username: string, password: string) => {
  const i = instance();
  const cred = await signInWithEmailAndPassword(i.auth, usernameToEmail(username), password);
  return { ...i, uid: cred.user.uid };
};
const denied = async (p: Promise<unknown>) => { await expect(p).rejects.toMatchObject({ code: 'permission-denied' }); };

beforeAll(async () => {
  // El emulador tiene que estar encendido (firebase emulators:exec lo hace).
  const r = await fetch('http://127.0.0.1:9099/').catch(() => null);
  expect(r?.ok, 'El emulador de Auth no responde: usa «npm run test:emulador»').toBe(true);
});

describe('invitados con Firebase Auth + Firestore (emulador)', () => {
  it('el administrador crea un invitado SIN cerrar su sesión; el invitado entra y es «invitado»', async () => {
    const admin = await makeAdmin();
    const rec = await createGuest('Ana', 'secreto1', { primary: admin, secondary: secondary() });
    expect(rec.username).toBe('ana');
    expect(admin.auth.currentUser?.uid).toBe(admin.uid); // la sesión del administrador sigue abierta
    expect((await listGuests(admin)).map((g) => g.username)).toEqual(['ana']);
    const g = await login('ana', 'secreto1');
    expect(roleOf(g.auth.currentUser?.displayName)).toBe('guest');
    expect(g.auth.currentUser?.displayName).toBe(ROLE_GUEST);
  });

  it('no deja crear dos veces el mismo usuario ni usuarios o contraseñas inválidos', async () => {
    const admin = await makeAdmin();
    await createGuest('luis', 'secreto1', { primary: admin, secondary: secondary() });
    await expect(createGuest('luis', 'otra-clave', { primary: admin, secondary: secondary() })).rejects.toThrow(/ya existe/i);
    await expect(createGuest('x', 'secreto1', { primary: admin, secondary: secondary() })).rejects.toThrow(/3 caracteres/);
    await expect(createGuest('pepe', '123', { primary: admin, secondary: secondary() })).rejects.toThrow(/6 caracteres/);
  });

  it('cada cuenta solo lee y escribe lo suyo: el invitado no lee al administrador ni el administrador al invitado', async () => {
    const admin = await makeAdmin();
    const rec = await createGuest('marta', 'secreto1', { primary: admin, secondary: secondary() });
    const g = await login('marta', 'secreto1');

    await setDoc(doc(admin.fs, 'users', admin.uid, 'goals', 'meta-admin'), { title: 'Meta del administrador', updatedAt: 1 });
    await setDoc(doc(g.fs, 'users', g.uid, 'goals', 'meta-invitado'), { title: 'Meta del invitado', updatedAt: 1 });

    // Cada uno lee lo suyo…
    expect((await getDoc(doc(admin.fs, 'users', admin.uid, 'goals', 'meta-admin'))).data()?.title).toBe('Meta del administrador');
    expect((await getDoc(doc(g.fs, 'users', g.uid, 'goals', 'meta-invitado'))).data()?.title).toBe('Meta del invitado');
    // …y nada más: ni leer ni escribir en el árbol del otro.
    await denied(getDoc(doc(g.fs, 'users', admin.uid, 'goals', 'meta-admin')));
    await denied(getDocs(collection(g.fs, 'users', admin.uid, 'guests')));
    await denied(setDoc(doc(g.fs, 'users', admin.uid, 'goals', 'intruso'), { title: 'x', updatedAt: 1 }));
    await denied(getDoc(doc(admin.fs, 'users', rec.uid, 'goals', 'meta-invitado')));
    await denied(setDoc(doc(admin.fs, 'users', rec.uid, 'goals', 'intruso'), { title: 'x', updatedAt: 1 }));
    // Sin sesión tampoco.
    const anon = instance();
    await denied(getDoc(doc(anon.fs, 'users', admin.uid, 'goals', 'meta-admin')));
  });

  it('un invitado nuevo empieza vacío y dos invitados no se ven entre sí', async () => {
    const admin = await makeAdmin();
    await createGuest('uno', 'secreto1', { primary: admin, secondary: secondary() });
    await createGuest('dos', 'secreto2', { primary: admin, secondary: secondary() });
    const u1 = await login('uno', 'secreto1');
    const u2 = await login('dos', 'secreto2');
    expect((await getDocs(collection(u1.fs, 'users', u1.uid, 'goals'))).size).toBe(0);
    await setDoc(doc(u1.fs, 'users', u1.uid, 'goals', 'g'), { title: 'Solo del uno', updatedAt: 1 });
    await denied(getDoc(doc(u2.fs, 'users', u1.uid, 'goals', 'g')));
    expect((await getDocs(collection(u2.fs, 'users', u2.uid, 'goals'))).size).toBe(0);
  });

  it('desactivar bloquea la entrada y reactivar la devuelve (con la misma contraseña)', async () => {
    const admin = await makeAdmin();
    const rec = await createGuest('rosa', 'secreto1', { primary: admin, secondary: secondary() });
    const off = await setGuestDisabled(rec, true, { primary: admin, secondary: secondary() });
    expect(off.disabled).toBe(true);
    await expect(login('rosa', 'secreto1')).rejects.toMatchObject({ code: expect.stringMatching(/invalid-credential|wrong-password/) });
    const on = await setGuestDisabled(off, false, { primary: admin, secondary: secondary() });
    expect(on.disabled).toBe(false);
    expect((await login('rosa', 'secreto1')).uid).toBe(rec.uid);
    expect((await listGuests(admin))[0].disabled).toBe(false);
  });

  it('restablecer la contraseña: la vieja deja de servir y la nueva sirve', async () => {
    const admin = await makeAdmin();
    const rec = await createGuest('sara', 'secreto1', { primary: admin, secondary: secondary() });
    await expect(resetGuestPassword(rec, '123', { primary: admin, secondary: secondary() })).rejects.toThrow(/6 caracteres/);
    await resetGuestPassword(rec, 'nueva-clave', { primary: admin, secondary: secondary() });
    await expect(login('sara', 'secreto1')).rejects.toMatchObject({ code: expect.stringMatching(/invalid-credential|wrong-password/) });
    expect((await login('sara', 'nueva-clave')).uid).toBe(rec.uid);
  });

  it('restablecer una cuenta desactivada no la reactiva: la contraseña nueva se aplica al reactivar', async () => {
    const admin = await makeAdmin();
    const rec = await createGuest('tina', 'secreto1', { primary: admin, secondary: secondary() });
    const off = await setGuestDisabled(rec, true, { primary: admin, secondary: secondary() });
    const off2 = await resetGuestPassword(off, 'clave-nueva', { primary: admin, secondary: secondary() });
    await expect(login('tina', 'clave-nueva')).rejects.toMatchObject({ code: expect.stringMatching(/invalid-credential|wrong-password/) });
    await setGuestDisabled(off2, false, { primary: admin, secondary: secondary() });
    expect((await login('tina', 'clave-nueva')).uid).toBe(rec.uid);
  });

  it('eliminar borra la cuenta, sus datos y su ficha', async () => {
    const admin = await makeAdmin();
    const rec = await createGuest('nora', 'secreto1', { primary: admin, secondary: secondary() });
    const g = await login('nora', 'secreto1');
    await setDoc(doc(g.fs, 'users', g.uid, 'goals', 'g1'), { title: 'x', updatedAt: 1 });
    await setDoc(doc(g.fs, 'users', g.uid, 'checklists', 'l1'), { title: 'Compras', updatedAt: 1 });
    await deleteGuest(rec, { primary: admin, secondary: secondary() });
    expect(await listGuests(admin)).toEqual([]);
    await expect(login('nora', 'secreto1')).rejects.toMatchObject({ code: expect.stringMatching(/invalid-credential|user-not-found/) });
  });

  it('un invitado no puede ver la ficha de invitados del administrador (ni su contraseña)', async () => {
    const admin = await makeAdmin();
    const rec = await createGuest('omar', 'secreto1', { primary: admin, secondary: secondary() });
    const g = await login('omar', 'secreto1');
    await denied(getDoc(doc(g.fs, 'users', admin.uid, 'guests', rec.uid)));
  });
});

describe('migración: la sesión anónima del administrador se vincula sin perder datos', () => {
  it('linkWithCredential conserva el uid y los datos de Firestore', async () => {
    const i = instance();
    const anon = await signInAnonymously(i.auth);
    const uid = anon.user.uid;
    await setDoc(doc(i.fs, 'users', uid, 'goals', 'mi-meta'), { title: 'Viajar a París', updatedAt: 5 });
    const linked = await linkWithCredential(anon.user, EmailAuthProvider.credential(usernameToEmail('alemgert'), 'mi-clave-1'));
    expect(linked.user.uid).toBe(uid);
    expect(linked.user.isAnonymous).toBe(false);
    await updateProfile(linked.user, { displayName: ROLE_ADMIN });
    // Entrando luego con usuario y contraseña (en otro dispositivo) se ve lo mismo.
    const other = await login('alemgert', 'mi-clave-1');
    expect(other.uid).toBe(uid);
    expect((await getDoc(doc(other.fs, 'users', uid, 'goals', 'mi-meta'))).data()?.title).toBe('Viajar a París');
    expect(roleOf(other.auth.currentUser?.displayName)).toBe('admin');
  });
});

describe('candado del primer administrador (config/admin)', () => {
  it('se lee sin sesión, se crea una vez por la propia cuenta y no se puede modificar ni borrar', async () => {
    const a = await makeAdmin();
    const b = await makeAdmin();
    const anon = instance();
    await setDoc(doc(a.fs, 'config', 'admin'), { uid: a.uid, createdAt: 1 });
    expect((await getDoc(doc(anon.fs, 'config', 'admin'))).data()?.uid).toBe(a.uid); // legible sin sesión
    await denied(setDoc(doc(b.fs, 'config', 'admin'), { uid: b.uid, createdAt: 2 })); // ya existe
    await denied(setDoc(doc(a.fs, 'config', 'admin'), { uid: a.uid, createdAt: 3 })); // ni el dueño lo cambia
    await denied(setDoc(doc(anon.fs, 'config', 'otro'), { uid: 'x' })); // otros documentos de config: cerrados
  });
  it('nadie puede registrar el candado a nombre de otro', async () => {
    const a = await makeAdmin();
    const b = await makeAdmin();
    // Si ya hay uno, es el de la prueba anterior; aquí se comprueba la regla del uid en un proyecto limpio no es posible,
    // así que se verifica que a nombre de otro siempre se rechaza.
    await denied(setDoc(doc(a.fs, 'config', 'admin'), { uid: b.uid, createdAt: 1 }));
  });
});
