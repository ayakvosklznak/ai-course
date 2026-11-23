import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { entitlementsOf } from '@/lib/entitlements';

export const dynamic = 'force-dynamic';

export default async function MePage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/me');

  const entitlements = await entitlementsOf(user.id);
  const active = entitlements.filter((item) => item.active);

  return (
    <main className="content">
      <div className="admin">
        <div className="admin-head">
          <h1>Мои доступы</h1>
          <span className="admin-role">{user.login}</span>
        </div>

        {active.length === 0 ? (
          <div className="admin-card">
            <p className="admin-meta">
              Действующих доступов нет. Если вы оплатили курс — сообщите администратору свой логин,
              и он откроет доступ.
            </p>
          </div>
        ) : (
          <div className="admin-card">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Продукт</th>
                  <th>Срок</th>
                </tr>
              </thead>
              <tbody>
                {active.map((item) => (
                  <tr key={item.id}>
                    <td>{item.productTitle}</td>
                    <td>
                      {item.validUntil
                        ? `до ${item.validUntil.toLocaleDateString('ru-RU')}`
                        : 'бессрочно'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="admin-actions">
          <Link className="btn" href="/change-password">
            Сменить пароль
          </Link>
          <Link className="btn" href="/">
            К курсу
          </Link>
        </div>
      </div>
    </main>
  );
}
