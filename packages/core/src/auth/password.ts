import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';

function scrypt(password: string, salt: Buffer, keylen: number, options: { N: number; r: number; p: number }) {
  return new Promise<Buffer>((resolve, reject) => {
    scryptCallback(password, salt, keylen, options, (error, derived) => {
      if (error) reject(error);
      else resolve(derived);
    });
  });
}

const N = 16384;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;

/** Формат: scrypt$N$r$p$соль$хеш — параметры рядом, чтобы их можно было повышать. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, { N, r: R, p: P });

  return ['scrypt', N, R, P, salt.toString('base64'), derived.toString('base64')].join('$');
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) return false;

  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;

  const [, n, r, p, saltB64, hashB64] = parts;
  const salt = Buffer.from(saltB64, 'base64');
  const expected = Buffer.from(hashB64, 'base64');

  const derived = await scrypt(password.normalize('NFKC'), salt, expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  });

  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

const MIN_LENGTH = 10;

/** Список самых частых паролей: проверяется без внешних запросов. */
const COMMON_PASSWORDS = new Set([
  '1234567890',
  '12345678901',
  'qwerty12345',
  'qwertyuiop',
  'password10',
  'password123',
  'passw0rd123',
  'qazwsxedc',
  'letmein123',
  'iloveyou123',
  'administrator',
  'welcome123',
  '1q2w3e4r5t',
  '123qweasdzx',
]);

export type PasswordProblem = 'too-short' | 'same-as-login' | 'too-common';

export function checkPassword(password: string, login: string): PasswordProblem | null {
  if (password.length < MIN_LENGTH) return 'too-short';
  if (password.trim().toLowerCase() === login.trim().toLowerCase()) return 'same-as-login';
  if (COMMON_PASSWORDS.has(password.toLowerCase())) return 'too-common';
  return null;
}

export const PASSWORD_MESSAGES: Record<PasswordProblem, string> = {
  'too-short': `Пароль должен быть не короче ${MIN_LENGTH} символов`,
  'same-as-login': 'Пароль не должен совпадать с логином',
  'too-common': 'Такой пароль слишком часто используют. Выберите другой',
};
