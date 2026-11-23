const LOGIN_PATTERN = /^[a-z0-9][a-z0-9._-]{2,31}$/;

export type LoginProblem = 'invalid' | 'taken';

export const LOGIN_MESSAGE =
  'Логин: 3–32 символа, латиница, цифры, точка, дефис или подчёркивание; начинается с буквы или цифры';

/** Приводит логин к каноническому виду: вход регистронезависим. */
export function normalizeLogin(login: string): string {
  return login.trim().toLowerCase();
}

export function isValidLogin(login: string): boolean {
  return LOGIN_PATTERN.test(normalizeLogin(login));
}
