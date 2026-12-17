import type { Category } from './types';

export type ThemeArt =
  | 'camera' | 'clapper' | 'pizza' | 'dumbbell' | 'sneaker' | 'plane' | 'eiffel' | 'house' | 'car' | 'coins'
  | 'speech' | 'bulb' | 'briefcase' | 'megaphone' | 'book' | 'calendar' | 'mountains' | 'sprout';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// El primer patrón que coincide gana, así que van de lo más específico a lo más general.
const RULES: Array<[RegExp, ThemeArt]> = [
  [/video|reel|grabar|edicion/, 'clapper'],
  [/camara|foto|fotograf|lente/, 'camera'],
  [/pizza|comida|comer|peso\b|nutri|menu|dieta|cocin|receta/, 'pizza'],
  [/correr|running|cardio|\bkm\b|maraton|trotar/, 'sneaker'],
  [/ejercicio|resistencia|gimnas|fuerza|pesas|mancuerna|entren|musculo|deporte/, 'dumbbell'],
  [/ahorr|dinero|presupuesto|euro|pago|ingreso|deuda|inversi|entrada/, 'coins'],
  [/viaj|vuelo|avion|hotel|vacacion|maleta|pasaje|paris|europa/, 'plane'],
  [/\bauto\b|carro|coche|vehiculo|licencia de conducir/, 'car'],
  [/mud|piso\b|casa|hogar|depart|alquil|inmobili|orden/, 'house'],
  [/ingles|english|idioma|frances|aleman|conversaci/, 'speech'],
  [/agencia|publicidad|marca\b|logo|campana|anuncio/, 'megaphone'],
  [/cliente|prospec|negocio|oferta|propuesta|venta|contactar/, 'briefcase'],
  [/estudi|leer|lectura|libro|curso|aprender/, 'book'],
  [/planific|organiz|agenda|calendario|rutina|semana/, 'calendar'],
  [/idea|crear|proyecto|dise/, 'bulb'],
];

const BY_CATEGORY: Record<Category, ThemeArt> = {
  viajes: 'plane', creatividad: 'bulb', negocio: 'briefcase', dinero: 'coins', hogar: 'house', salud: 'dumbbell', idiomas: 'speech',
};

/** Dibujo según las palabras del texto, o null si ninguna encaja. */
export function artMatch(text: string): ThemeArt | null {
  const t = norm(text);
  for (const [re, art] of RULES) if (re.test(t)) return art;
  return null;
}

/** Dibujo que mejor representa el tema: primero por palabras del título, luego por la categoría. */
export function artFor(text: string, category?: Category): ThemeArt {
  return artMatch(text) ?? (category ? BY_CATEGORY[category] : 'sprout');
}
