// Firebase se carga bajo demanda (import dinámico): si no hay configuración o el
// usuario nunca activa la nube, ese código ni se descarga.
const env = import.meta.env;
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
};

export const firebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);

/** Solo para pruebas con el emulador de Firebase (VITE_FIREBASE_EMULATOR=1): nunca toca la nube real. */
export const useEmulator = env.VITE_FIREBASE_EMULATOR === '1';
const EMU_HOST = (env.VITE_FIREBASE_EMULATOR_HOST as string | undefined) ?? '127.0.0.1';

export interface FirebaseServices {
  auth: import('firebase/auth').Auth;
  fs: import('firebase/firestore').Firestore;
}

let cached: Promise<FirebaseServices & { app: import('firebase/app').FirebaseApp }> | null = null;

export function loadFirebase() {
  if (!firebaseConfigured) return Promise.reject(new Error('Firebase no está configurado (faltan las variables VITE_FIREBASE_*).'));
  cached ??= (async () => {
    const [{ initializeApp }, { getAuth, connectAuthEmulator }, { getFirestore, connectFirestoreEmulator }] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
      import('firebase/firestore'),
    ]);
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const fs = getFirestore(app);
    if (useEmulator) {
      connectAuthEmulator(auth, `http://${EMU_HOST}:9099`, { disableWarnings: true });
      connectFirestoreEmulator(fs, EMU_HOST, 8080);
    }
    return { app, auth, fs };
  })();
  return cached;
}

/**
 * Segunda instancia de Firebase (con otro nombre y sin guardar la sesión): sirve para crear o gestionar cuentas
 * de invitados SIN cerrar la sesión del administrador, que vive en la instancia principal.
 */
export async function loadSecondary(): Promise<FirebaseServices> {
  const [{ initializeApp, getApps, getApp }, { initializeAuth, inMemoryPersistence, connectAuthEmulator }, { getFirestore, connectFirestoreEmulator }] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
  ]);
  const NAME = 'rumbo-invitados';
  const existing = getApps().some((a) => a.name === NAME);
  const app = existing ? getApp(NAME) : initializeApp(firebaseConfig, NAME);
  // En memoria: al cerrar la pestaña no queda ninguna sesión de invitado guardada en el navegador del administrador.
  const auth = existing ? (await import('firebase/auth')).getAuth(app) : initializeAuth(app, { persistence: inMemoryPersistence });
  const fs = getFirestore(app);
  if (useEmulator && !existing) {
    connectAuthEmulator(auth, `http://${EMU_HOST}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(fs, EMU_HOST, 8080);
  }
  return { auth, fs };
}
