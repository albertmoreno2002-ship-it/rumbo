/**
 * Badging API (https://developer.mozilla.org/docs/Web/API/Badging_API):
 * navigator.setAppBadge(n) / navigator.clearAppBadge(). Solo funciona con la app
 * instalada; en iOS exige además haber concedido permiso de notificaciones.
 */
type BadgeNav = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

export const badgeSupported = (nav: Navigator = navigator): boolean =>
  typeof (nav as BadgeNav).setAppBadge === 'function';

export async function updateBadge(count: number, nav: Navigator = navigator): Promise<boolean> {
  const n = nav as BadgeNav;
  if (!badgeSupported(nav)) return false;
  try {
    if (count > 0) await n.setAppBadge!(count);
    else await n.clearAppBadge?.();
    return true;
  } catch {
    return false; // permiso denegado o contexto no soportado
  }
}
