import { DEFAULT_GOAL_POINTS, DEFAULT_REMINDER_POINTS, levelThreshold } from './points';

export interface PointRule { title: string; text: string }

/** Las reglas del marcador, escritas a partir de las mismas constantes que usa la app (no pueden quedar desfasadas). */
export function pointRules(): PointRule[] {
  const g = DEFAULT_GOAL_POINTS;
  return [
    { title: 'Hábitos diarios', text: 'Cada hábito suma sus puntos una vez al día. Los de Casa suman por separado.' },
    { title: 'Metas semanales', text: 'Cuentas las veces; los puntos llegan al alcanzar el objetivo de la semana.' },
    { title: 'Metas', text: `Al completarlas: anual ${g.year}, mensual ${g.month}, semanal ${g.week} y del día ${g.day} puntos, salvo que les pongas otra cifra.` },
    { title: 'Recordatorios', text: `Cada recordatorio hecho suma ${DEFAULT_REMINDER_POINTS} puntos.` },
    { title: 'Niveles', text: `Subes de nivel con el total ganado: nivel 2 a los ${levelThreshold(2)} puntos, nivel 3 a los ${levelThreshold(3)}, nivel 4 a los ${levelThreshold(4)}…` },
    { title: 'Sin castigo', text: 'Lo que no haces no resta puntos. Queda en «¿Por qué no lo hice?» para que veas el patrón.' },
    { title: 'Recompensas', text: 'Canjear gasta puntos disponibles, pero no baja tu total ni tu nivel.' },
  ];
}
