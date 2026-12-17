import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import s from './celebrate.module.css';

export interface CelebrateOpts {
  points?: number;
  label?: string;
}
const Ctx = createContext<(o?: CelebrateOpts) => void>(() => {});
export const useCelebrate = () => useContext(Ctx);

interface Particle { a: number; d: number; r: number; kind: 'star' | 'dot' | 'leaf'; color: string; size: number }
interface Burst extends CelebrateOpts { id: number; parts: Particle[] }

const COLORS = ['var(--accent)', 'var(--forest-2)', '#ffd96b', '#9fd3da', '#ffb08a'];
let counter = 0;

function makeParts(): Particle[] {
  return Array.from({ length: 22 }, (_, i) => ({
    a: (i / 22) * Math.PI * 2 + Math.random() * 0.4,
    d: 90 + Math.random() * 110,
    r: Math.random() * 360 - 180,
    kind: (['star', 'dot', 'leaf'] as const)[i % 3],
    color: COLORS[i % COLORS.length],
    size: 10 + Math.random() * 10,
  }));
}

function Shape({ kind, color, size }: Pick<Particle, 'kind' | 'color' | 'size'>) {
  if (kind === 'dot') return <svg width={size} height={size} viewBox="0 0 10 10"><circle cx="5" cy="5" r="4.200" fill={color} stroke="var(--ink)" strokeWidth="1" /></svg>;
  if (kind === 'leaf') return <svg width={size} height={size} viewBox="0 0 10 10"><path d="M1 9C1 4 4 1 9 1c0 5-3 8-8 8z" fill={color} stroke="var(--ink)" strokeWidth="1" strokeLinejoin="round" /></svg>;
  return <svg width={size} height={size} viewBox="0 0 10 10"><path d="m5 .8 1.300 2.800 3 .4-2.200 2.100.6 3L5 7.600 2.300 9.100l.6-3L.7 4l3-.4z" fill={color} stroke="var(--ink)" strokeWidth=".8" strokeLinejoin="round" /></svg>;
}

export function CelebrateProvider({ children }: { children: ReactNode }) {
  const [bursts, setBursts] = useState<Burst[]>([]);
  const reduce = useReducedMotion();
  const fire = useCallback((o: CelebrateOpts = {}) => {
    const id = ++counter;
    setBursts((b) => [...b, { id, ...o, parts: makeParts() }]);
    if ('vibrate' in navigator) navigator.vibrate?.(18);
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 1600);
  }, []);
  const value = useMemo(() => fire, [fire]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className={s.layer} aria-live="polite">
        <AnimatePresence>
          {bursts.map((b) => (
            <motion.div key={b.id} className={s.burst} initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {!reduce &&
                b.parts.map((p, i) => (
                  <motion.span
                    key={i}
                    className={s.part}
                    initial={{ x: 0, y: 0, scale: 0.2, rotate: 0, opacity: 1 }}
                    animate={{ x: Math.cos(p.a) * p.d, y: Math.sin(p.a) * p.d + 30, scale: 1, rotate: p.r, opacity: 0 }}
                    transition={{ duration: 1.1, ease: [0.15, 0.8, 0.3, 1] }}
                  >
                    <Shape kind={p.kind} color={p.color} size={p.size} />
                  </motion.span>
                ))}
              <motion.div
                className={s.badge}
                initial={{ scale: 0.4, y: 10, opacity: 0 }}
                animate={{ scale: 1, y: -34, opacity: 1 }}
                exit={{ opacity: 0, y: -70 }}
                transition={{ type: 'spring', stiffness: 380, damping: 18 }}
              >
                {b.points ? `+${b.points}` : '✓'}
                <span className={s.label}>{b.label ?? 'Hecho'}</span>
              </motion.div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}
