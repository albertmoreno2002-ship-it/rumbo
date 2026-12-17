import { Navigate, useSearchParams } from 'react-router-dom';
import { isHorizon } from '../lib/periods';

/** Enlaces antiguos (`/#/?h=month&p=2027-03`): llevan a la pestaña que ahora corresponde. */
export function LegacyHome() {
  const [params] = useSearchParams();
  const h = params.get('h');
  const p = params.get('p');
  const to = !isHorizon(h) ? '/hoy' : h === 'year' ? '/anio' : h === 'month' ? '/mes' : h === 'week' ? '/semana' : '/hoy';
  return <Navigate to={p && h !== 'day' ? `${to}?p=${encodeURIComponent(p)}` : to} replace />;
}
