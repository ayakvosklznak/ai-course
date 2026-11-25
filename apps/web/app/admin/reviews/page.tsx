import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser, isStaff } from '@/lib/auth';
import { pendingOpenAnswers } from '@/lib/quiz-attempts';

export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  'bad-decision': 'Не выбрано решение',
  'not-found': 'Ответ не найден',
  'already-reviewed': 'Этот ответ уже проверен',
};

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/admin/reviews');
  if (!isStaff(user)) {
    return (
      <main className="content">
        <div className="auth">
          <h1>Доступ закрыт</h1>
          <p className="auth-lead">
            Раздел доступен только администратору и владельцу. Вы вошли как{' '}
            <strong>{user.login}</strong>.
          </p>
          <Link className="btn" href="/">
            На главную
          </Link>
        </div>
      </main>
    );
  }

  const { ok, error } = await searchParams;
  const pending = await pendingOpenAnswers();

  return (
    <main className="content">
      <div className="admin">
        <div className="admin-head">
          <h1>Открытые ответы</h1>
          <span className="admin-role">{pending.length} на проверке</span>
        </div>

        <div className="admin-actions">
          <Link className="btn" href="/admin/quizzes">
            К статистике квизов
          </Link>
        </div>

        {error ? <div className="auth-error">{ERRORS[error] ?? 'Не получилось'}</div> : null}
        {ok ? <div className="admin-ok">Решение сохранено, балл ученика пересчитан</div> : null}

        {pending.length === 0 ? (
          <div className="admin-card">
            <p className="admin-meta">Непроверенных ответов нет.</p>
          </div>
        ) : (
          pending.map((item) => (
            <section className="admin-card" key={item.answerId}>
              <h2>
                {item.quizTitle} · вопрос {item.questionNumber}
              </h2>
              <p className="admin-meta">
                Ученик {item.login} · попытка {item.attemptNumber} ·{' '}
                {item.submittedAt.toLocaleDateString('ru-RU')}
              </p>
              <p>
                <strong>{item.prompt}</strong>
              </p>
              <blockquote className="quiz-open-answer">{item.text || 'Ответ пустой'}</blockquote>

              <form
                action={`/api/admin/reviews/${item.answerId}/review`}
                method="post"
                className="admin-inline"
              >
                <button className="btn primary" type="submit" name="decision" value="accepted">
                  Засчитать
                </button>
                <button className="btn-danger" type="submit" name="decision" value="rejected">
                  Не засчитывать
                </button>
              </form>
            </section>
          ))
        )}
      </div>
    </main>
  );
}
