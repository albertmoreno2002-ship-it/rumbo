import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useNow, useReminders } from '../db/hooks';
import { classify, pendingCount } from '../lib/reminders';
import { updateBadge } from '../lib/badge';
import { showSystemNotification } from '../lib/notify';
import { Icon } from './Icons';
import { useResolver } from './Resolver';
import s from './watcher.module.css';

interface Toast { id: string; text: string; reminderId?: string; to?: string }

const KEY = 'rumbo:notified';
const loadNotified = (): Set<string> => {
  try { return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]')); } catch { return new Set(); }
};
const saveNotified = (set: Set<string>) => {
  try { localStorage.setItem(KEY, JSON.stringify([...set].slice(-300))); } catch { /* sin espacio */ }
};

/**
 * Mientras la app está abierta: actualiza la insignia del icono, avisa cuando un
 * recordatorio llega a su hora (notificación del sistema si hay permiso y la app está
 * en segundo plano; aviso dentro de la app siempre) y deja el contador visible.
 */
export function Watcher() {
  const reminders = useReminders();
  const now = useNow(15_000);
  const nav = useNavigate();
  const resolver = useResolver();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const notified = useRef(loadNotified());
  const first = useRef(true);
  const count = useMemo(() => pendingCount(reminders, now), [reminders, now]);

  // Insignia del icono (Badging API). Si no hay soporte, el contador se ve dentro de la app.
  useEffect(() => { void updateBadge(count); }, [count]);

  useEffect(() => {
    const fresh: Toast[] = [];
    for (const r of reminders) {
      const key = `${r.id}:${r.dueAt}`;
      if (r.status !== 'open' || classify(r, now) !== 'overdue' || notified.current.has(key)) continue;
      notified.current.add(key);
      // Lo que ya estaba vencido al abrir no se vuelve a anunciar: sale en la hoja de pendientes.
      if (first.current || now - r.dueAt > 30 * 60_000) continue;
      fresh.push({ id: key, text: r.title, reminderId: r.id });
      if (document.visibilityState === 'hidden') void showSystemNotification('Recordatorio · Reminder', r.title, key);
    }
    first.current = false;
    saveNotified(notified.current);
    if (fresh.length) {
      setToasts((t) => [...t, ...fresh]);
      for (const f of fresh) setTimeout(() => setToasts((t) => t.filter((x) => x.id !== f.id)), 14_000);
    }
  }, [reminders, now]);

  return (
    <div className={s.host} aria-live="assertive">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div key={t.id} className={s.toast} initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -60, opacity: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 30 }}>
            <Icon name="bell" size={20} />
            <span className={s.text}><strong>Ahora:</strong> {t.text}</span>
            <button type="button" className={s.go} onClick={() => { setToasts((x) => x.filter((y) => y.id !== t.id)); if (t.reminderId) resolver.open(t.reminderId); else if (t.to) nav(t.to); }}>Ver</button>
            <button type="button" className={s.x} aria-label="Cerrar aviso" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}><Icon name="x" size={16} /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
