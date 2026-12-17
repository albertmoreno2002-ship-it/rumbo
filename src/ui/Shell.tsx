import { useMemo } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useNow, useReminders } from '../db/hooks';
import { classify, pendingCount } from '../lib/reminders';
import { Icon } from './Icons';
import { PointsChip } from './PointsChip';
import { useResolver } from './Resolver';
import { Watcher } from './Watcher';
import s from './shell.module.css';

const TABS = [
  { to: '/hoy', label: 'Hoy', icon: 'today', match: ['/hoy'] },
  { to: '/semana', label: 'Semana', icon: 'week', match: ['/semana'] },
  { to: '/mes', label: 'Mes', icon: 'month', match: ['/mes'] },
  { to: '/anio', label: 'Año', icon: 'goals', match: ['/anio', '/meta'] },
  { to: '/mas', label: 'Más', icon: 'more', match: ['/mas', '/recuento', '/recompensas', '/ayuda', '/repaso'] },
];
const inside = (path: string, bases: string[]) => bases.some((b) => path === b || path.startsWith(`${b}/`));

export function Shell() {
  const loc = useLocation();
  const reminders = useReminders();
  const now = useNow();
  const resolver = useResolver();
  const { pending, overdue } = useMemo(
    () => ({ pending: pendingCount(reminders, now), overdue: reminders.filter((r) => classify(r, now) === 'overdue').length }),
    [reminders, now],
  );
  return (
    <div className={s.app}>
      <Watcher />
      <header className={s.header}>
        <div className={s.brand}>
          <span className={s.dot} aria-hidden="true" />
          Rumbo
        </div>
        <div className={s.headRight}><PointsChip /></div>
      </header>
      {overdue > 0 && (
        <button type="button" className={s.overdue} onClick={() => resolver.openOverdue()}>
          <Icon name="bell" size={18} />
          <span>{overdue} pendiente{overdue > 1 ? 's' : ''} vencido{overdue > 1 ? 's' : ''}</span>
          <strong>Resolver <Icon name="arrow" size={16} /></strong>
        </button>
      )}
      <main className={s.main} key={loc.pathname}>
        <Outlet />
      </main>
      <nav className={s.nav} aria-label="Principal">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} aria-current={inside(loc.pathname, t.match) ? 'page' : undefined} className={`${s.tab} ${inside(loc.pathname, t.match) ? s.active : ''}`}>
            <span className={s.iconWrap}>
              <Icon name={t.icon} size={24} />
              {t.to === '/hoy' && pending > 0 && <span className={s.count} aria-label={`${pending} pendiente${pending === 1 ? '' : 's'}`}>{pending > 9 ? '9+' : pending}</span>}
            </span>
            <span className={s.tabLabel}>{t.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
