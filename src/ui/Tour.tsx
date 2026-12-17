import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useLiveQuery } from '../db/hooks';
import { db } from '../db/db';
import { TOUR_EVENT, TOUR_KEY, TOUR_SCREENS, readTour, writeTour, type TourState } from '../lib/ayuda';
import { Button } from './kit';
import { Icon } from './Icons';
import s from './tour.module.css';

/** Recorrido de la primera apertura: 3 pantallas que se pueden saltar. También se abre desde Ayuda. */
export function TourHost() {
  const loc = useLocation();
  // Marca antigua en IndexedDB: quien ya vio el recorrido con la versión anterior no lo vuelve a ver.
  const legacy = useLiveQuery(async () => (await db.settings.get(TOUR_KEY)) ?? null, []);
  const [seen, setSeen] = useState<TourState | null>(() => readTour());
  const [forced, setForced] = useState(false);
  const [step, setStep] = useState(0);
  const first = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = () => { setStep(0); setForced(true); };
    window.addEventListener(TOUR_EVENT, on);
    return () => window.removeEventListener(TOUR_EVENT, on);
  }, []);

  const quiet = loc.pathname === '/arranque' || loc.pathname === '/cierre';
  // `legacy === undefined`: la base todavía no respondió. Solo se abre solo la primera vez.
  const open = forced || (seen === null && legacy === null && !quiet);

  useEffect(() => {
    if (legacy && seen === null) { writeTour('visto'); setSeen('visto'); }
  }, [legacy, seen]);

  const finish = useCallback((how: TourState) => {
    setForced(false);
    writeTour(how);
    setSeen(how);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && finish('saltado');
    document.addEventListener('keydown', onKey);
    first.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, step, finish]);

  const last = step === TOUR_SCREENS.length - 1;
  const cur = TOUR_SCREENS[step];
  // Sin animación de salida: al saltar o terminar, el recorrido se desmonta en el acto.
  if (!open) return null;
  return (
        <motion.div className={s.backdrop} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className={s.card} ref={first} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="tour-title">
            <button type="button" className={s.skip} onClick={() => finish('saltado')}>Saltar</button>
            <div className={s.ico} aria-hidden="true"><Icon name={cur.icon} size={44} strokeWidth={1.8} /></div>
            <h2 id="tour-title">{cur.title}</h2>
            <p>{cur.text}</p>
            <div className={s.dots} role="img" aria-label={`Pantalla ${step + 1} de ${TOUR_SCREENS.length}`}>
              {TOUR_SCREENS.map((_, i) => <span key={i} className={i === step ? s.on : ''} />)}
            </div>
            <div className={s.actions}>
              {step > 0 ? <Button variant="ghost" onClick={() => setStep(step - 1)}>Atrás</Button> : <span />}
              <Button variant="accent" onClick={() => (last ? finish('visto') : setStep(step + 1))}>
                {last ? 'Empezar' : 'Siguiente'} <Icon name="arrow" size={18} strokeWidth={3} />
              </Button>
            </div>
          </div>
        </motion.div>
  );
}
