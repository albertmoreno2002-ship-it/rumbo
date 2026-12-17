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

let cached: Promise<{
  auth: import('firebase/auth').Auth;
  fs: import('firebase/firestore').Firestore;
}> | null = null;

export function loadFirebase() {
  if (!firebaseConfigured) return Promise.reject(new Error('Firebase no está configurado (faltan las variables VITE_FIREBASE_*).'));
  cached ??= (async () => {
    const [{ initializeApp }, { getAuth }, { getFirestore }] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
      import('firebase/firestore'),
    ]);
    const app = initializeApp(firebaseConfig);
    return { auth: getAuth(app), fs: getFirestore(app) };
  })();
  return cached;
}
