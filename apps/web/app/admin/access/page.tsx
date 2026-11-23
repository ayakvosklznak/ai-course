import Link from 'next/link';
import { redirect } from 'next/navigation';
import CopyBlock from '@/components/CopyBlock';
import { getCurrentUser, isStaff } from '@/lib/auth';
import { getPrisma } from '@/lib/db';
import {
  accessLetter,
  entitlementsOf,
  listProducts,
  searchStudents,
} from '@/lib/entitlements';
import { normalizeLogin } from '@ai-course/core/auth';

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams: Promise<{ login?: string; ok?: string; error?: string }>;
}

const ERRORS: Record<string, string> = {
  'login-required': 'Укажите логин ученика',
  'unknown-product': 'Неизвестный продукт',
  'bad-date': 'Дата указана неверно',
  'reason-required': 'Отзыв требует причины',
  'already-revoked': 'Доступ уже отозван',
  'not-found': 'Доступ не найден',
};

const OK: Record<string, string> = {
  granted: 'Доступ выдан',
  extended: 'Срок доступа обновлён',
  revoked: 'Доступ отозван',
};

export default async function AccessPage({ searchParams }: PageProps) {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/admin/access');

  if (!isStaff(user)) {
    return (
      <main className="content">
        <div className="auth">
          <h1>Доступ закрыт</h1>
          <p className="auth-lead">
            Раздел доступен только администратору и владельцу. Вы вошли как <strong>{user.login}</strong>.
          </p>
          <Link className="btn" href="/">
            На главную
          </Link>
        </div>
      </main>
    );
  }

  const { login, ok, error } = await searchParams;
  const products = listProducts();
  const query = login ? normalizeLogin(login) : '';

  const found = query ? await getPrisma().user.findUnique({ where: { login: query } }) : null;
  const entitlements = found ? await entitlementsOf(found.id) : [];
  const activeEntitlement = entitlements.find((item) => item.active) ?? null;
  const students = await searchStudents(query);

  const message = error ? ERRORS[error] ?? 'Не получилось' : ok ? OK[ok] ?? 'Готово' : null;
  const isError = Boolean(error);

  return (
    <main className="content">
      <div className="admin">
        <div className="admin-head">
          <h1>Доступы</h1>
          <span className="admin-role">{user.role === 'OWNER' ? 'владелец' : 'администратор'}</span>
        </div>

        <form className="admin-search" method="get" action="/admin/access">
          <input
            name="login"
            defaultValue={login ?? ''}
            placeholder="Логин ученика"
            aria-label="Поиск по логину"
          />
          <button className="btn" type="submit">
            Найти
          </button>
        </form>

        {message ? (
          <div className={isError ? 'auth-error' : 'admin-ok'}>{message}</div>
        ) : null}

        {found ? (
          <section className="admin-card">
            <h2>{found.login}</h2>
            <p className="admin-meta">
              Роль: {found.role.toLowerCase()}
              {found.contact ? ` · контакт: ${found.contact}` : ' · контакт не указан'}
              {found.passwordHash ? '' : ' · ещё не регистрировался'}
            </p>

            <h3>Доступы</h3>
            {entitlements.length === 0 ? (
              <p className="admin-meta">Доступов нет.</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Продукт</th>
                    <th>Срок</th>
                    <th>Состояние</th>
                    <th>Отзыв</th>
                  </tr>
                </thead>
                <tbody>
                  {entitlements.map((item) => (
                    <tr key={item.id}>
                      <td>{item.productTitle}</td>
                      <td>
                        {item.validUntil
                          ? `до ${item.validUntil.toLocaleDateString('ru-RU')}`
                          : 'бессрочно'}
                      </td>
                      <td>
                        {item.active ? (
                          <span className="badge-ok">действует</span>
                        ) : (
                          <span className="badge-off">
                            {item.revokedAt ? 'отозван' : 'истёк'}
                            {item.revokeReason ? `: ${item.revokeReason}` : ''}
                          </span>
                        )}
                      </td>
                      <td>
                        {item.active ? (
                          <form
                            action={`/api/admin/access/${item.id}/revoke`}
                            method="post"
                            className="admin-inline"
                          >
                            <input name="reason" placeholder="причина" required />
                            <button className="btn-danger" type="submit">
                              Отозвать
                            </button>
                          </form>
                        ) : (
                          <span className="admin-meta">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <h3>Выдать доступ</h3>
            <form action="/api/admin/access/grant" method="post" className="admin-form">
              <input type="hidden" name="login" value={found.login} />

              <label className="field">
                <span>Продукт</span>
                <select name="product" defaultValue={products[0]?.slug}>
                  {products.map((product) => (
                    <option key={product.slug} value={product.slug}>
                      {product.title}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Действует до (пусто — бессрочно)</span>
                <input type="date" name="until" />
              </label>

              <label className="field">
                <span>Заметка (необязательно)</span>
                <input name="note" placeholder="например, оплата 23.11, тариф Full" />
              </label>

              <button className="btn primary" type="submit">
                Выдать доступ
              </button>
            </form>

            {activeEntitlement ? (
              <>
                <h3>Текст для ученика</h3>
                <CopyBlock
                  label="Текст доступа для передачи ученику"
                  text={accessLetter(
                    found.login,
                    activeEntitlement.productSlug,
                    activeEntitlement.validUntil,
                  )}
                />
              </>
            ) : (
              <p className="admin-meta">
                Текст для ученика появится, когда у него будет действующий доступ.
              </p>
            )}
          </section>
        ) : (
          <section className="admin-card">
            <h2>Последние ученики</h2>
            {students.length === 0 ? (
              <p className="admin-meta">Никого не найдено. Введите логин, чтобы выдать доступ новому.</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Логин</th>
                    <th>Контакт</th>
                    <th>Активных доступов</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => (
                    <tr key={student.id}>
                      <td>
                        <Link href={`/admin/access?login=${encodeURIComponent(student.login)}`}>
                          {student.login}
                        </Link>
                      </td>
                      <td>{student.contact ?? '—'}</td>
                      <td>{student.activeCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <h3>Выдать доступ новому логину</h3>
            <form action="/api/admin/access/grant" method="post" className="admin-form">
              <label className="field">
                <span>Логин</span>
                <input name="login" required placeholder="например, ivan" />
              </label>

              <label className="field">
                <span>Продукт</span>
                <select name="product" defaultValue={products[0]?.slug}>
                  {products.map((product) => (
                    <option key={product.slug} value={product.slug}>
                      {product.title}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Действует до (пусто — бессрочно)</span>
                <input type="date" name="until" />
              </label>

              <button className="btn primary" type="submit">
                Выдать доступ
              </button>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}
