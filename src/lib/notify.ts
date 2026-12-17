/**
 * Notification API: https://developer.mozilla.org/docs/Web/API/Notification
 * En iPhone solo existe con la app instalada en la pantalla de inicio (iOS/iPadOS 16.4+)
 * y el permiso debe pedirse desde un gesto del usuario.
 */
export type Perm = NotificationPermission | 'unsupported';

export const permission = (): Perm => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);

export async function requestPermission(): Promise<Perm> {
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/** Muestra una notificación del sistema. Devuelve false si no se pudo (entonces la app usa el aviso interno). */
export async function showSystemNotification(title: string, body: string, tag: string, url = '#/hoy'): Promise<boolean> {
  if (permission() !== 'granted') return false;
  const opts: NotificationOptions = { body, tag, icon: `${import.meta.env.BASE_URL}icon-192.png`, data: { url } };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, opts);
      return true;
    }
  } catch {
    /* sigue al constructor */
  }
  try {
    new Notification(title, opts);
    return true;
  } catch {
    return false; // p. ej. iOS no permite el constructor fuera del service worker
  }
}
