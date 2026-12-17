// Código extra que vite-plugin-pwa añade al service worker (workbox.importScripts).
// Al tocar una notificación: enfoca la app abierta o la abre en la ruta indicada.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const hash = (event.notification.data && event.notification.data.url) || '#/hoy';
  const target = new URL(self.registration.scope + hash).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
          c.navigate?.(target);
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
