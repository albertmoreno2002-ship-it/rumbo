import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useLiveQuery } from '../db/hooks';
import { db } from '../db/db';
import { setSetting } from '../db/repo';
import { TOUR_EVENT, TOUR_KEY, TOUR_SCREENS } from '../lib/ayuda';
import { Button } from './kit';
import { Icon } from './Icons';
import s from './tour.module.css';

/** Recorrido de la primera apertura: 3 pantallas que se pueden saltar. También se abre desde Ayuda. */
export function TourHost() {
  const loc = useLocation();
  const flag = useLiveQuery(async () => (await db.settings.get(TOUR_KEY)) ?? null, []);
  const [forced, setForced] = useState(false);
  const [step, setStep] = useState(0);
  const first = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = () => { setStep(0); setForced(true); };
    window.addEventListener(TOUR_EVENT, on);
    return () => window.removeEventListener(TOUR_EVENT, on);
  }, []);

  const quiet = loc.pathname === '/arranque' || loc.pathname === '/cierre';
  // `flag === undefined`: la base todavía no respondió; `null`: no hay marca, es la primera vez.
  const open = forced || (flag === null && !quiet);

  const finish = useCallback(async () => {
    setForced(false);
    await setSetting(TOUR_KEY, true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && void finish();
    document.addEventListener('keydown', onKey);
    first.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, step, finish]);

  const last = step === TOUR_SCREENS.length - 1;
  const cur = TOUR_SCREENS[step];
  return (
    <AnimatePresence>
      {open && (
        <motion.div className={s.backdrop} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className={s.card} ref={first} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="tour-title">
            <button type="button" className={s.skip} onClick={() => void finish()}>Saltar</button>
            <div className={s.ico} aria-hidden="true"><Icon name={cur.icon} size={44} strokeWidth={1.8} /></div>
            <h2 id="tour-title">{cur.title}</h2>
            <p>{cur.text}</p>
            <div className={s.dots} role="img" aria-label={`Pantalla ${step + 1} de ${TOUR_SCREENS.length}`}>
              {TOUR_SCREENS.map((_, i) => <span key={i} className={i === step ? s.on : ''} />)}
            </div>
            <div className={s.actions}>
              {step > 0 ? <Button variant="ghost" onClick={() => setStep(step - 1)}>Atrás</Button> : <span />}
              <Button variant="accent" onClick={() => (last ? void finish() : setStep(step + 1))}>
                {last ? 'Empezar' : 'Siguiente'} <Icon name="arrow" size={18} strokeWidth={3} />
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
