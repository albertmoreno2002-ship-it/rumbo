// Cuentas de Rumbo: el usuario escribe un NOMBRE DE USUARIO y por dentro se convierte en un correo ficticio
// (usuario@rumbo.local) para poder usar Firebase Auth con correo y contraseña. No hay verificación por correo.

export const EMAIL_DOMAIN = 'rumbo.local';
/** Se guarda en el perfil de Firebase Auth para distinguir al administrador de los invitados. */
export const ROLE_ADMIN = 'rumbo:admin';
export const ROLE_GUEST = 'rumbo:invitado';
export type Role = 'admin' | 'guest';

export const MIN_PASSWORD = 6;
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;

/** «  María.R » → «maría.r» sin espacios; sin acentos para que sirva en un correo. */
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '');
}

/** Devuelve el mensaje de error en español, o null si el usuario es válido. */
export function usernameError(raw: string): string | null {
  const u = normalizeUsername(raw);
  if (!u) return 'Escribe un usuario.';
  if (u.length < 3) return 'El usuario necesita al menos 3 caracteres.';
  if (u.length > 30) return 'El usuario puede tener 30 caracteres como máximo.';
  if (!USERNAME_RE.test(u)) return 'Usa solo letras, números, punto, guion o guion bajo.';
  return null;
}

export function passwordError(p: string): string | null {
  if (!p) return 'Escribe una contraseña.';
  if (p.length < MIN_PASSWORD) return `La contraseña necesita al menos ${MIN_PASSWORD} caracteres.`;
  return null;
}

export const usernameToEmail = (raw: string): string => `${normalizeUsername(raw)}@${EMAIL_DOMAIN}`;
export const emailToUsername = (email: string | null | undefined): string => (email ?? '').replace(new RegExp(`@${EMAIL_DOMAIN.replace('.', '\\.')}$`), '');

export const roleOf = (displayName: string | null | undefined): Role => (displayName === ROLE_GUEST ? 'guest' : 'admin');

/** Nombre de la base local de cada perfil: el administrador conserva «rumbo» (así no se toca ni un dato) y cada invitado tiene la suya. */
export const ADMIN_DB = 'rumbo';
export const guestDbName = (uid: string) => `rumbo-u-${uid}`;
export const DB_KEY = 'rumbo:db';

/** Contraseña aleatoria para dejar una cuenta «desactivada» (nadie la conoce). */
export function randomPassword(length = 24): string {
  const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint32Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}
