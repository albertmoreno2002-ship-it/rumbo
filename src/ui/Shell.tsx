import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Icon } from './Icons';
import { PointsChip } from './PointsChip';
import s from './shell.module.css';

const TABS = [
  { to: '/', label: 'Metas', icon: 'goals', end: true },
  { to: '/hoy', label: 'Hoy', icon: 'today' },
  { to: '/recuento', label: 'Recuento', icon: 'recount' },
  { to: '/yo', label: 'Yo', icon: 'me' },
];

export function Shell() {
  const loc = useLocation();
  return (
    <div className={s.app}>
      <header className={s.header}>
        <div className={s.brand}>
          <span className={s.dot} aria-hidden="true" />
          Rumbo
        </div>
        <div className={s.headRight}><PointsChip /></div>
      </header>
      <main className={s.main} key={loc.pathname}>
        <Outlet />
      </main>
      <nav className={s.nav} aria-label="Principal">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `${s.tab} ${isActive ? s.active : ''}`}>
            <span className={s.iconWrap}>
              <Icon name={t.icon} size={24} />
            </span>
            <span className={s.tabLabel}>{t.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
