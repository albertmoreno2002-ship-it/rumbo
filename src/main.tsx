import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Solo en desarrollo: acceso a la base desde la consola del navegador para depurar.
if (import.meta.env.DEV) {
  void import('./db/db').then((m) => ((window as unknown as { __db: unknown }).__db = m.db));
}
