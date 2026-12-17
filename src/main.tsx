import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import App from './App';
import { registerSW } from 'virtual:pwa-register';
import { initAuth } from './auth/session';
import { watchResume } from './db/resume';

// Service worker: la app se descarga entera y funciona sin conexión. Se actualiza sola.
registerSW({
  immediate: true,
  // iOS deja la app abierta días en segundo plano: al volver se busca versión nueva (y se recarga sola),
  // para no quedarse con código viejo con fallos ya corregidos.
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    const check = () => { if (document.visibilityState === 'visible') void reg.update().catch(() => {}); };
    document.addEventListener('visibilitychange', check);
    setInterval(check, 30 * 60 * 1000);
  },
});
watchResume();
// La sincronización arranca desde initAuth, solo cuando ya se sabe quién es el usuario y qué base local le toca.
void initAuth();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Solo en desarrollo: acceso a la base desde la consola del navegador para depurar.
if (import.meta.env.DEV) {
  void import('./db/db').then((m) => ((window as unknown as { __db: unknown }).__db = m.db));
}
