import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser, isStaff } from '@/lib/auth';
import { getQuiz } from '@/lib/quiz';
import { quizStats } from '@/lib/quiz-attempts';

export const dynamic = 'force-dynamic';

export default async function QuizStatsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/admin/quizzes');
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

  const stats = await quizStats();

  return (
    <main className="content">
      <div className="admin">
        <div className="admin-head">
          <h1>Квизы</h1>
          <span className="admin-role">{user.role === 'OWNER' ? 'владелец' : 'администратор'}</span>
        </div>

        <div className="admin-actions">
          <Link className="btn" href="/course/assessments/progress-tracker">
            Как выглядит трекер у ученика
          </Link>
        </div>

        {stats.length === 0 ? (
          <div className="admin-card">
            <p className="admin-meta">Попыток пока нет: ученики ещё не проходили квизы.</p>
          </div>
        ) : (
          <div className="admin-card">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Ученик</th>
                  <th>Квиз</th>
                  <th>Попыток</th>
                  <th>Лучший балл</th>
                  <th>Проходной</th>
                  <th>Последняя</th>
                </tr>
              </thead>
              <tbody>
                {stats.map((item) => (
                  <tr key={`${item.login}-${item.quizSlug}`}>
                    <td>{item.login}</td>
                    <td>{getQuiz(item.quizSlug)?.title ?? item.quizSlug}</td>
                    <td>{item.attempts}</td>
                    <td>
                      {item.bestScore} из {item.maxScore}
                    </td>
                    <td>
                      {item.maxScore > 0 && item.bestScore / item.maxScore >= 0.7 ? (
                        <span className="badge-ok">сдан</span>
                      ) : (
                        <span className="badge-off">не сдан</span>
                      )}
                    </td>
                    <td>{item.lastSubmittedAt.toLocaleDateString('ru-RU')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
