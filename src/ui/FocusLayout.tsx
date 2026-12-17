import { Link, Outlet } from 'react-router-dom';
import { Icon } from './Icons';
import { Watcher } from './Watcher';
import s from './focuslayout.module.css';

/** Pantalla completa y sin pestañas para /arranque y /cierre: pocas opciones, nada que distraiga. */
export function FocusLayout() {
  return (
    <div className={s.wrap}>
      <Watcher />
      <Link to="/hoy" className={s.close} aria-label="Salir a Hoy"><Icon name="x" size={22} /></Link>
      <div className={s.inner}><Outlet /></div>
    </div>
  );
}
