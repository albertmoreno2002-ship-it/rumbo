import { describe, expect, it } from 'vitest';
import { ROLE_ADMIN, ROLE_GUEST, emailToUsername, guestDbName, normalizeUsername, passwordError, randomPassword, roleOf, usernameError, usernameToEmail } from '../src/lib/account';

describe('usuario → correo interno', () => {
  it('el usuario se convierte en usuario@rumbo.local, sin acentos ni mayúsculas', () => {
    expect(usernameToEmail('  María.R ')).toBe('maria.r@rumbo.local');
    expect(usernameToEmail('Ana')).toBe('ana@rumbo.local');
    expect(emailToUsername('ana@rumbo.local')).toBe('ana');
    expect(emailToUsername(null)).toBe('');
    expect(normalizeUsername('Ana Lía')).toBe('analia');
  });
  it('valida usuario y contraseña con mensajes en español', () => {
    expect(usernameError('')).toMatch(/Escribe un usuario/);
    expect(usernameError('ab')).toMatch(/3 caracteres/);
    expect(usernameError('a'.repeat(31))).toMatch(/30/);
    expect(usernameError('ana pérez!')).toMatch(/solo letras/);
    expect(usernameError('ana_perez-2')).toBeNull();
    expect(passwordError('')).toMatch(/Escribe/);
    expect(passwordError('12345')).toMatch(/6 caracteres/);
    expect(passwordError('123456')).toBeNull();
  });
  it('el rol sale del perfil: solo «invitado» es invitado; todo lo demás es administrador', () => {
    expect(roleOf(ROLE_GUEST)).toBe('guest');
    expect(roleOf(ROLE_ADMIN)).toBe('admin');
    expect(roleOf(null)).toBe('admin');
  });
  it('cada invitado tiene su propia base local y el administrador conserva la de siempre', () => {
    expect(guestDbName('u1')).not.toBe(guestDbName('u2'));
    expect(guestDbName('u1')).not.toBe('rumbo');
  });
  it('la contraseña aleatoria de «desactivado» es larga y distinta cada vez', () => {
    const a = randomPassword(); const b = randomPassword();
    expect(a).toHaveLength(24);
    expect(a).not.toBe(b);
  });
});
