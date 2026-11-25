import Link from 'next/link';
import PageShell from '@/components/PageShell';
import { getFirstCourse } from '@/lib/content';
import { plural, STATUS_LABELS } from '@/lib/labels';

export default function HomePage() {
  const course = getFirstCourse();

  if (!course) {
    return (
      <main className="content">
        <div className="home">
          <h1>Курс не найден</h1>
          <p className="home-lead">
            В каталоге <code>content/</code> нет ни одного курса из списка видимых продуктов
            (<code>VISIBLE_COURSES</code>).
          </p>
        </div>
      </main>
    );
  }

  const firstChapter = course.parts[0]?.chapters[0];

  return (
    <PageShell course={course} home>
      <main className="content">
        <div className="home">
          <div className="home-eyebrow">Воркбук по AI-агентам</div>
          <h1>AI-агент в инженерной работе</h1>
          <p className="home-lead">
            Практический курс: за 90 минут — первый проверяемый результат, за 20 часов — рабочая
            система и комплект артефактов: AGENTS.md, skills, требования, спецификация, ADR,
            проверки и ревью.
          </p>

          <div className="home-actions">
            {firstChapter ? (
              <Link className="btn primary" href={firstChapter.href}>
                Начать читать
              </Link>
            ) : null}
          </div>

          <div className="home-cards">
            <div className="home-card">
              <h3>{course.title}</h3>
              <p>
                {course.parts.length}{' '}
                {plural(course.parts.length, 'часть', 'части', 'частей')} и{' '}
                {course.parts.reduce((total, part) => total + part.chapters.length, 0)}{' '}
                {plural(
                  course.parts.reduce((total, part) => total + part.chapters.length, 0),
                  'материал',
                  'материала',
                  'материалов',
                )}
                : от рабочей среды и контекста агента до артефактов и командного процесса.
              </p>
              <span className="tag">{STATUS_LABELS[course.status] ?? course.status}</span>
            </div>
          </div>

          <h2 className="home-section-title">Содержание</h2>
          <div className="home-toc">
            {course.parts.map((part, index) => (
              <details key={part.dir} className="home-toc-part" open={index === 0}>
                <summary>
                  <span className="home-toc-title">{part.title}</span>
                  <span className="home-toc-count">{part.chapters.length}</span>
                </summary>
                <ul className="home-toc-list">
                  {part.chapters.map((chapter) => (
                    <li key={chapter.href}>
                      <Link href={chapter.href}>{chapter.title}</Link>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </div>
      </main>
    </PageShell>
  );
}
