import type { Metadata } from 'next';
import Link from 'next/link';
import PageShell from '@/components/PageShell';
import { getFirstCourse } from '@/lib/content';
import { plural, STATUS_LABELS } from '@/lib/labels';
import { renderMarkdown } from '@/lib/markdown';
import { getProgramOverview } from '@/lib/program';

export const metadata: Metadata = {
  title: 'Программа курса',
  description: 'Краткая программа курса: модули, темы, объём и результаты.',
};

export default function ProgramPage() {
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

  const program = getProgramOverview(course);
  const firstChapter = course.parts[0]?.chapters[0];
  const outcomes = program.outcomes ? renderMarkdown(program.outcomes) : null;

  const facts = [
    { label: 'Аудитория', value: program.facts.audience },
    { label: 'Формат', value: program.facts.format },
    { label: 'Основной инструмент', value: program.facts.tool },
    { label: 'Операционные системы', value: program.facts.systems },
  ].filter((fact): fact is { label: string; value: string } => Boolean(fact.value));

  return (
    <PageShell course={course}>
      <main className="content">
        <div className="home program">
          <div className="home-eyebrow">Программа курса</div>
          <h1>{course.title}</h1>
          <p className="home-lead">
            {program.facts.promise ??
              'Практический курс о работе с AI-агентом: контекст, правила, артефакты и проверяемый результат.'}
          </p>

          <div className="program-meta">
            <span>
              {course.parts.length} {plural(course.parts.length, 'часть', 'части', 'частей')}
            </span>
            <span>
              {program.chapterCount}{' '}
              {plural(program.chapterCount, 'материал', 'материала', 'материалов')}
            </span>
            <span>{program.facts.version ?? STATUS_LABELS[course.status] ?? course.status}</span>
          </div>

          {facts.length > 0 ? (
            <dl className="program-facts">
              {facts.map((fact) => (
                <div key={fact.label} className="program-fact">
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          {outcomes ? (
            <>
              <h2 className="home-section-title">Чему учит курс</h2>
              <div
                className="program-outcomes"
                dangerouslySetInnerHTML={{ __html: outcomes.html }}
              />
            </>
          ) : null}

          <h2 className="home-section-title">Из чего состоит курс</h2>
          <div className="home-toc">
            {program.parts.map((part, index) => (
              <details key={part.dir} className="home-toc-part" open={index === 0}>
                <summary>
                  <span className="home-toc-title">{part.title}</span>
                  {part.duration ? (
                    <span className="program-part-duration">{part.duration}</span>
                  ) : null}
                  <span className="home-toc-count">{part.chapters.length}</span>
                </summary>
                <div className="program-part-body">
                  {part.goal ? <p className="program-part-goal">{part.goal}</p> : null}
                  <ul className="home-toc-list">
                    {part.chapters.map((chapter) => (
                      <li key={chapter.href}>
                        <Link href={chapter.href}>{chapter.title}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            ))}
          </div>

          <div className="home-actions program-cta">
            {firstChapter ? (
              <Link className="btn primary" href={firstChapter.href}>
                Начать читать
              </Link>
            ) : null}
            <Link className="btn" href="/">
              На главную
            </Link>
          </div>
        </div>
      </main>
    </PageShell>
  );
}
