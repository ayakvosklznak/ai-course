import Link from 'next/link';
import { redirect } from 'next/navigation';
import { authMessage, LOGIN_MESSAGE } from '@/lib/auth-messages';
import { getCurrentUser } from '@/lib/auth';

interface PageProps {
  searchParams: Promise<{ error?: string; login?: string }>;
}

export const dynamic = 'force-dynamic';

export default async function RegisterPage({ searchParams }: PageProps) {
  const { error, login } = await searchParams;
  const user = await getCurrentUser();
  if (user && !user.mustChangePassword) redirect('/');

  return (
    <main className="content">
      <div className="auth">
        <h1>Регистрация</h1>
        <p className="auth-lead">
          Достаточно логина и пароля. Письмо с подтверждением не приходит — почта не нужна.
        </p>

        {authMessage(error) ? <div className="auth-error">{authMessage(error)}</div> : null}

        <form action="/api/auth/register" method="post" className="auth-form">
          <label className="field">
            <span>Логин</span>
            <input name="login" defaultValue={login ?? ''} autoComplete="username" required autoFocus />
            <small>{LOGIN_MESSAGE}</small>
          </label>

          <label className="field">
            <span>Пароль</span>
            <input name="password" type="password" autoComplete="new-password" required />
            <small>Не короче 10 символов и не совпадает с логином</small>
          </label>

          <label className="field">
            <span>Контакт для связи (необязательно)</span>
            <input name="contact" autoComplete="email" />
            <small>Нужен только администратору, чтобы найти вас при сбросе пароля</small>
          </label>

          <button className="btn primary" type="submit">
            Зарегистрироваться
          </button>
        </form>

        <p className="auth-help">
          Платный доступ открывает администратор: после регистрации сообщите ему свой логин.
        </p>

        <p className="auth-switch">
          Уже есть учётная запись? <Link href="/login">Войти</Link>
        </p>
      </div>
    </main>
  );
}
