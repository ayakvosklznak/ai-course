import Link from 'next/link';
import { resolveContentHref, type CourseNode } from '@/lib/content';
import { plural } from '@/lib/labels';
import { renderMarkdown } from '@/lib/markdown';
import { getProgramOverview } from '@/lib/program';

const FACT_ORDER: { key: 'audience' | 'format' | 'tool' | 'systems'; label: string }[] = [
  { key: 'audience', label: 'Аудитория' },
  { key: 'format', label: 'Формат' },
  { key: 'tool', label: 'Основной инструмент' },
  { key: 'systems', label: 'Операционные системы' },
];

export default function ProgramSection({ course }: { course: CourseNode }) {
  const program = getProgramOverview(course);
  const firstChapter = course.parts[0]?.chapters[0];
  const outcomes = program.outcomes
    ? renderMarkdown(program.outcomes, {
        resolveHref: (href) => resolveContentHref(course.dir, '', href),
      })
    : null;

  const facts = FACT_ORDER.map(({ key, label }) => ({
    label,
    value: program.facts[key],
  })).filter((fact): fact is { label: string; value: string } => Boolean(fact.value));

  return (
    <section className="home-section program-block" id="program">
      <div className="program-head">
        <h2 className="home-section-title">Программа курса</h2>
        <div className="program-meta">
          <span>
            {course.parts.length} {plural(course.parts.length, 'часть', 'части', 'частей')}
          </span>
          <span>
            {program.chapterCount}{' '}
            {plural(program.chapterCount, 'материал', 'материала', 'материалов')}
          </span>
        </div>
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
        <div className="program-block-outcomes">
          <h3 className="program-subtitle">Чему учит курс</h3>
          <div
            className="program-outcomes"
            dangerouslySetInnerHTML={{ __html: outcomes.html }}
          />
        </div>
      ) : null}

      <h3 className="program-subtitle">Из чего состоит курс</h3>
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

      {firstChapter ? (
        <div className="home-actions program-start">
          <Link className="btn primary" href={firstChapter.href}>
            Начать обучение
          </Link>
        </div>
      ) : null}
    </section>
  );
}
