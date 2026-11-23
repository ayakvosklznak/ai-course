import { redirect } from 'next/navigation';
import { authMessage } from '@/lib/auth-messages';
import { getCurrentUser } from '@/lib/auth';

interface PageProps {
  searchParams: Promise<{ error?: string }>;
}

export const dynamic = 'force-dynamic';

export default async function ChangePasswordPage({ searchParams }: PageProps) {
  const { error } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect('/login?error=no-session');

  return (
    <main className="content">
      <div className="auth">
        <h1>Новый пароль</h1>
        <p className="auth-lead">
          {user.mustChangePassword
            ? 'Администратор выдал временный пароль. Задайте свой, чтобы продолжить.'
            : 'Смена пароля. После сохранения вход останется активным на этом устройстве.'}
        </p>

        {authMessage(error) ? <div className="auth-error">{authMessage(error)}</div> : null}

        <form action="/api/auth/change-password" method="post" className="auth-form">
          {user.mustChangePassword ? null : (
            <label className="field">
              <span>Текущий пароль</span>
              <input name="currentPassword" type="password" autoComplete="current-password" required />
            </label>
          )}

          <label className="field">
            <span>Новый пароль</span>
            <input name="password" type="password" autoComplete="new-password" required autoFocus />
            <small>Не короче 10 символов и не совпадает с логином</small>
          </label>

          <label className="field">
            <span>Повторите пароль</span>
            <input name="repeat" type="password" autoComplete="new-password" required />
          </label>

          <button className="btn primary" type="submit">
            Сохранить пароль
          </button>
        </form>

        <form action="/api/auth/logout-all" method="post" className="auth-form">
          <button className="btn" type="submit">
            Выйти на всех устройствах
          </button>
        </form>
      </div>
    </main>
  );
}
