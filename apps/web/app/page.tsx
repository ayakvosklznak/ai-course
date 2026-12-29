import type { Metadata } from 'next';
import Link from 'next/link';
import PageShell from '@/components/PageShell';
import ProgramSection from '@/components/ProgramSection';
import { getFirstCourse } from '@/lib/content';
import { plural } from '@/lib/labels';

export const metadata: Metadata = {
  title: { absolute: 'AI-агент в инженерной работе' },
  description: 'Практический курс по работе с AI-агентами в инженерной практике.',
};

const GAINS = [
  'AGENTS.md, который реально влияет на поведение агента',
  'Карта проекта и реестр источников',
  'Skills для повторяющихся задач',
  'Требования, спецификация и ADR',
  'Тест-план, runbook и чек-лист ревью',
  'Пакет артефактов, который можно показать команде',
];

const STEPS = [
  {
    time: '90 минут',
    title: 'Быстрый старт',
    text: 'Первый артефакт, проверка diff и коммит — до начала полной программы.',
  },
  {
    time: '20 часов',
    title: 'Ядро',
    text: 'Рабочий процесс целиком: среда, контекст, артефакты, командная работа.',
  },
  {
    time: '2–3 часа',
    title: 'Ролевой трек',
    text: 'Артефакты и проверки под вашу роль — от разработки до менеджмента.',
  },
  {
    time: '3 часа',
    title: 'Capstone',
    text: 'Полный цикл на учебной системе и оценка пакета артефактов по рубрике.',
  },
];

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
  const chapterCount = course.parts.reduce((total, part) => total + part.chapters.length, 0);

  return (
    <PageShell course={course} landing>
      <main className="content">
        <div className="home">
          <div className="home-eyebrow">Воркбук по AI-агентам</div>
          <h1>AI-агент в инженерной работе</h1>
          <p className="home-lead">
            Практический курс о том, как встроить AI-агента в реальную инженерную работу: управлять
            контекстом и правилами, получать проверяемый результат и доказывать его через Git. За
            90 минут — первый результат, за 20 часов — рабочая система и комплект артефактов для
            команды. Состав, модули и время — в{' '}
            <Link href="#program">программе курса</Link>.
          </p>

          <p className="home-note">
            {course.parts.length} {plural(course.parts.length, 'часть', 'части', 'частей')} ·{' '}
            {chapterCount} {plural(chapterCount, 'материал', 'материала', 'материалов')} · быстрый
            старт бесплатно
          </p>

          <div className="home-actions">
            {firstChapter ? (
              <Link className="btn primary" href={firstChapter.href}>
                Начать бесплатно
              </Link>
            ) : null}
            <Link className="btn" href="#program">
              Программа курса
            </Link>
          </div>

          <section className="home-section">
            <h2 className="home-section-title">Что вы получите</h2>
            <ul className="home-gains">
              {GAINS.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section className="home-section">
            <h2 className="home-section-title">Как проходит курс</h2>
            <div className="home-cards home-steps">
              {STEPS.map((step) => (
                <div key={step.title} className="home-card">
                  <span className="home-kicker">{step.time}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              ))}
            </div>
          </section>

          <ProgramSection course={course} />

          <section className="home-section">
            <h2 className="home-section-title">Кому подходит</h2>
            <p className="home-text">
              Разработчики, QA-инженеры, DevOps/SRE, системные и бизнес-аналитики, менеджеры и
              владельцы продукта. Нужны базовый Git и доступ к CLI-агенту — глубокое
              программирование не требуется.
            </p>
          </section>

          <section className="home-author">
            <span className="home-kicker">Автор курса</span>
            <p>
              Системный аналитик с более чем 5 годами работы в больших компаниях — СберТех и Яндекс.
              Курс вырос из рабочей практики: требования, спецификации, артефакты и ревью, которые
              проходят в реальных командах.
            </p>
          </section>

          <section className="home-cta">
            <h2>Начните с бесплатного быстрого старта</h2>
            <p className="home-text">
              Первый проверяемый результат — за 90 минут. Если формат подойдёт, переходите к полной
              программе.
            </p>
            <div className="home-actions">
              {firstChapter ? (
                <Link className="btn primary" href={firstChapter.href}>
                  Начать бесплатно
                </Link>
              ) : null}
              <Link className="btn" href="#program">
                Программа курса
              </Link>
            </div>
          </section>
        </div>
      </main>
    </PageShell>
  );
}
