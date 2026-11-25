import Link from 'next/link';
import { MAX_ATTEMPTS } from '@/lib/quiz';
import type { StudentQuizProgress } from '@/lib/quiz-attempts';

export interface TrackerQuiz {
  slug: string;
  title: string;
  chapterNumber: number | null;
  href: string;
  questions: number;
}

const PASS_SHARE = 0.7;

function statusOf(item: StudentQuizProgress | undefined): {
  label: string;
  className: string;
} {
  if (!item) return { label: 'не начат', className: 'tracker-state-empty' };
  if (item.passed) return { label: 'сдан', className: 'tracker-state-passed' };
  if (item.attempts >= MAX_ATTEMPTS) return { label: 'попытки исчерпаны', className: 'tracker-state-failed' };
  return { label: 'не сдан', className: 'tracker-state-todo' };
}

export default function QuizTracker({
  quizzes,
  progress,
  loggedIn,
}: {
  quizzes: TrackerQuiz[];
  progress: Map<string, StudentQuizProgress>;
  loggedIn: boolean;
}) {
  const passed = quizzes.filter((quiz) => progress.get(quiz.slug)?.passed).length;
  const started = quizzes.filter((quiz) => progress.has(quiz.slug)).length;
  const attempts = quizzes.reduce(
    (total, quiz) => total + (progress.get(quiz.slug)?.attempts ?? 0),
    0,
  );

  const scored = quizzes
    .map((quiz) => progress.get(quiz.slug))
    .filter((item): item is StudentQuizProgress => Boolean(item) && item!.maxScore > 0);
  const average = scored.length
    ? Math.round(
        (scored.reduce((total, item) => total + item.bestScore / item.maxScore, 0) / scored.length) *
          100,
      )
    : 0;

  const next = quizzes.find((quiz) => !progress.get(quiz.slug)?.passed);

  return (
    <div className="tracker">
      {loggedIn ? (
        <div className="tracker-summary">
          <div className="tracker-stat">
            <span className="tracker-stat-value">{passed}</span>
            <span className="tracker-stat-label">сдано из {quizzes.length}</span>
          </div>
          <div className="tracker-stat">
            <span className="tracker-stat-value">{started}</span>
            <span className="tracker-stat-label">квизов начато</span>
          </div>
          <div className="tracker-stat">
            <span className="tracker-stat-value">{attempts}</span>
            <span className="tracker-stat-label">попыток сделано</span>
          </div>
          <div className="tracker-stat">
            <span className="tracker-stat-value">{scored.length ? `${average}%` : '—'}</span>
            <span className="tracker-stat-label">средний лучший балл</span>
          </div>
        </div>
      ) : (
        <p className="quiz-note">
          Войдите, чтобы видеть свой прогресс: баллы сохраняются за учётной записью.{' '}
          <Link href="/login?next=/course/assessments/progress-tracker">Войти</Link>
        </p>
      )}

      {loggedIn && next ? (
        <Link className="tracker-next" href={next.href}>
          <span className="tracker-next-text">
            <span className="chapter-quiz-kicker">Продолжить проверку</span>
            <span className="chapter-quiz-title">{next.title}</span>
          </span>
          <span className="chapter-quiz-arrow" aria-hidden="true">
            →
          </span>
        </Link>
      ) : null}

      <table className="admin-table tracker-table">
        <thead>
          <tr>
            <th>Глава</th>
            <th>Квиз</th>
            <th>Попытки</th>
            <th>Лучший балл</th>
            <th>Статус</th>
            <th>Последняя</th>
          </tr>
        </thead>
        <tbody>
          {quizzes.map((quiz) => {
            const item = progress.get(quiz.slug);
            const status = statusOf(item);
            const passedShare =
              item && item.maxScore > 0 ? Math.round((item.bestScore / item.maxScore) * 100) : null;

            return (
              <tr key={quiz.slug}>
                <td>{quiz.chapterNumber ?? '—'}</td>
                <td>
                  <Link href={quiz.href}>{quiz.title}</Link>
                </td>
                <td>{item ? `${item.attempts} из ${MAX_ATTEMPTS}` : '—'}</td>
                <td>
                  {item ? `${item.bestScore} из ${item.maxScore}` : '—'}
                  {passedShare !== null && passedShare >= PASS_SHARE * 100 ? (
                    <span className="tracker-share"> {passedShare}%</span>
                  ) : null}
                </td>
                <td>
                  <span className={status.className}>{status.label}</span>
                </td>
                <td>{item ? item.lastSubmittedAt.toLocaleDateString('ru-RU') : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
