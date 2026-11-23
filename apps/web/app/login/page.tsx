import Link from 'next/link';
import { redirect } from 'next/navigation';
import { authMessage } from '@/lib/auth-messages';
import { getCurrentUser } from '@/lib/auth';

interface PageProps {
  searchParams: Promise<{ error?: string; next?: string }>;
}

export const dynamic = 'force-dynamic';

export default async function LoginPage({ searchParams }: PageProps) {
  const { error, next } = await searchParams;
  const user = await getCurrentUser();
  if (user && !user.mustChangePassword) redirect('/');

  const support = process.env.SUPPORT_CONTACT?.trim();

  return (
    <main className="content">
      <div className="auth">
        <h1>Вход</h1>
        <p className="auth-lead">Вход по логину и паролю. Почта не используется.</p>

        {authMessage(error) ? <div className="auth-error">{authMessage(error)}</div> : null}

        <form action="/api/auth/login" method="post" className="auth-form">
          <input type="hidden" name="next" value={next ?? '/'} />

          <label className="field">
            <span>Логин</span>
            <input name="login" autoComplete="username" required autoFocus />
          </label>

          <label className="field">
            <span>Пароль</span>
            <input name="password" type="password" autoComplete="current-password" required />
          </label>

          <button className="btn primary" type="submit">
            Войти
          </button>
        </form>

        <p className="auth-help">
          Забыли пароль? Восстановления по почте нет: напишите администратору
          {support ? ` — ${support}.` : '.'} Он выдаст временный пароль.
        </p>

        <p className="auth-switch">
          Нет учётной записи? <Link href="/register">Зарегистрироваться</Link>
        </p>
      </div>
    </main>
  );
}
