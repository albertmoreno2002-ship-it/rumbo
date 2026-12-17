import { Link } from 'react-router-dom';
import { HELP_STEPS, TOUR_EVENT } from '../lib/ayuda';
import { Button, Card } from '../ui/kit';
import { Icon } from '../ui/Icons';
import { Mountains } from '../ui/Art';
import s from './ayuda.module.css';

/** Ayuda: «Cómo funciona», en 4 pasos. */
export function Ayuda() {
  return (
    <div className={s.page}>
      <Link to="/mas" className={s.back}><Icon name="left" size={16} /> Más</Link>
      <header className={s.top}>
        <div>
          <p className={s.kicker}>Ayuda</p>
          <h1>Cómo funciona</h1>
        </div>
        <Mountains size={96} />
      </header>
      <p className="muted">Rumbo va de lo grande a lo pequeño. Son 4 pasos:</p>
      <ol className={s.steps}>
        {HELP_STEPS.map((st) => (
          <li key={st.id}>
            <Card className={s.step}>
              <span className={s.num} aria-hidden="true">{st.n}</span>
              <div className={s.body}>
                <h2>{st.title}</h2>
                <p>{st.text}</p>
                <Link to={st.to} className={s.go}>Ir a {st.title} <Icon name="arrow" size={16} /></Link>
              </div>
            </Card>
          </li>
        ))}
      </ol>
      <Card tight>
        <p><strong>Puntos:</strong> cumplir suma y no cumplir no resta. Mira «Cómo ganas puntos» en Más.</p>
      </Card>
      <Button block onClick={() => window.dispatchEvent(new Event(TOUR_EVENT))}>Ver el recorrido otra vez</Button>
    </div>
  );
}
