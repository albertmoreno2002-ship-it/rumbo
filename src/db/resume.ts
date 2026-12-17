import { db } from './db';

/**
 * iOS puede cerrar la conexión de IndexedDB mientras la app está en segundo plano.
 * Entonces las consultas en vivo se rompen y el marcador se queda con el último número
 * (parece «congelado») hasta recargar. Al volver a primer plano se comprueba la base,
 * se reabre si hace falta y se avisa a los hooks para que vuelvan a suscribirse.
 */
let epoch = 0;
const subs = new Set<() => void>();
export const getEpoch = () => epoch;
export const subscribeEpoch = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

let checking = false;
export async function ensureDbHealthy(): Promise<boolean> {
  if (checking) return true;
  checking = true;
  try {
    let healthy = db.isOpen();
    if (healthy) {
      try { await db.pointEvents.limit(1).toArray(); } catch { healthy = false; }
    }
    if (!healthy) {
      try { db.close(); await db.open(); } catch { return false; }
      epoch++;
      subs.forEach((f) => f());
    }
    return true;
  } finally {
    checking = false;
  }
}

export function watchResume(): () => void {
  const onVisible = () => { if (document.visibilityState === 'visible') void ensureDbHealthy(); };
  const onShow = (e: PageTransitionEvent) => { if (e.persisted) void ensureDbHealthy(); };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('pageshow', onShow);
  return () => {
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('pageshow', onShow);
  };
}
