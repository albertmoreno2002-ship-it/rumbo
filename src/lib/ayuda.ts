export interface HelpStep { id: 'anio' | 'mes' | 'semana' | 'hoy'; n: number; title: string; text: string; to: string; icon: string }

/** Los 4 pasos de «Cómo funciona»: de lo grande a lo de hoy. */
export const HELP_STEPS: HelpStep[] = [
  { id: 'anio', n: 1, title: 'Año', text: 'Escribe tus metas del año y, sobre todo, por qué te importan.', to: '/anio', icon: 'goals' },
  { id: 'mes', n: 2, title: 'Mes', text: 'Divide cada meta anual en metas mensuales: ¿qué paso toca este mes?', to: '/mes', icon: 'month' },
  { id: 'semana', n: 3, title: 'Semana', text: 'Reparte el mes en metas semanales y mira los recordatorios de cada día.', to: '/semana', icon: 'week' },
  { id: 'hoy', n: 4, title: 'Hoy', text: 'Elige hasta 3 prioridades, marca tus hábitos y cierra cada recordatorio.', to: '/hoy', icon: 'today' },
];

/** Pantallas del recorrido de primera vez (3, saltables). */
export const TOUR_SCREENS = [
  { title: 'Tu rumbo, paso a paso', text: 'Empiezas por lo grande, el año, y vas bajando: mes, semana y hoy. Así cada día sabes por qué haces lo que haces.', icon: 'goals' },
  { title: 'Hoy: tres prioridades', text: 'Cada día eliges hasta 3 prioridades, marcas tus hábitos y cierras los recordatorios con Hecho, Reprogramar o No hecho.', icon: 'today' },
  { title: 'Puntos sin castigo', text: 'Cumplir suma puntos y no cumplir no resta nada. Puedes canjear tus puntos por recompensas que eliges tú.', icon: 'gift' },
] as const;

export const TOUR_KEY = 'local:tour-done';
export const TOUR_EVENT = 'rumbo:tour';
