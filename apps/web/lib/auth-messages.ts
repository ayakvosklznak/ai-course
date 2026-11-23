import { isValidLogin, LOGIN_MESSAGE } from '@ai-course/core/auth';

export const AUTH_MESSAGES: Record<string, string> = {
  'login-taken': 'Этот логин уже занят. Выберите другой',
  'login-invalid': LOGIN_MESSAGE,
  'password-weak': 'Пароль слишком простой: не короче 10 символов и не совпадает с логином',
  'password-mismatch': 'Пароли не совпадают',
  'password-common': 'Такой пароль слишком часто используют. Выберите другой',
  throttled: 'Слишком много попыток. Подождите немного и попробуйте снова',
  'invalid-credentials': 'Неверный логин или пароль',
  'wrong-password': 'Текущий пароль указан неверно',
  'no-session': 'Сессия истекла. Войдите снова',
};

export function authMessage(code?: string): string | null {
  if (!code) return null;
  return AUTH_MESSAGES[code] ?? null;
}

export { isValidLogin, LOGIN_MESSAGE };
