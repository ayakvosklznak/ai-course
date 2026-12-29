import Link from 'next/link';
import PageShell from '@/components/PageShell';
import ProgramSection from '@/components/ProgramSection';
import type { CourseNode } from '@/lib/content';
import { plural } from '@/lib/labels';
import { getProgramOverview } from '@/lib/program';

const PROJECT_STEPS = [
  { title: 'Потребность и границы', text: 'Фиксируем проблему, цель, участников и то, что в рамки не входит.' },
  { title: 'Сценарии и данные', text: 'Уточняем поведение, сущности, правила и ограничения целостности.' },
  { title: 'API и интеграции', text: 'Описываем синхронные контракты, события и длительные операции.' },
  { title: 'Архитектура', text: 'Сравниваем варианты, определяем владельцев данных и разбираем отказы.' },
  { title: 'Итоговое изменение', text: 'Самостоятельно проводим изменение и защищаем решение перед командой.' },
];

const MOCK_INTERVIEWS = [
  {
    when: 'После требований и моделирования',
    checks: 'Уточнение задачи, границы, качество требований, выбор моделей.',
    result: 'Сильные стороны, конкретные пробелы и задачи для доработки.',
  },
  {
    when: 'После данных и API',
    checks: 'Модель данных, SQL, контракты, ошибки и доступ.',
    result: 'План исправления и повторная проверка сложных вопросов.',
  },
  {
    when: 'После интеграций и архитектуры',
    checks: 'Выбор обмена, повторы, согласованность, отказы и обоснование решений.',
    result: 'Обратная связь по разбору кейса.',
  },
  {
    when: 'В финале',
    checks: 'Полноценное техническое интервью: теория, кейс и защита опыта.',
    result: 'Приоритеты подготовки к реальным интервью.',
  },
];

export default function CourseLanding({ course }: { course: CourseNode }) {
  const program = getProgramOverview(course);
  const stages = program.parts.filter((part) => !part.isAppendix);
  const firstChapter = course.parts[0]?.chapters[0];

  return (
    <PageShell course={course} landing>
      <main className="content">
        <div className="home">
          <div className="home-eyebrow">Менторство по системной аналитике</div>
          <h1>{course.title}</h1>
          <p className="home-lead">
            {program.facts.promise ??
              'Маршрут обучения системному анализу: от уточнения бизнес-задачи до проектирования и защиты решения.'}
          </p>

          <p className="home-note">
            {stages.length} {plural(stages.length, 'этап', 'этапа', 'этапов')} ·{' '}
            {program.chapterCount} {plural(program.chapterCount, 'материал', 'материала', 'материалов')}{' '}
            · сквозной проект · 4 пробных собеседования
          </p>

          <div className="home-actions">
            <Link className="btn primary" href="#program">
              Программа курса
            </Link>
            {firstChapter ? (
              <Link className="btn" href={firstChapter.href}>
                Начать обучение
              </Link>
            ) : null}
          </div>

          <ProgramSection course={course} />

          <section className="home-section">
            <h2 className="home-section-title">Сквозной проект</h2>
            <p className="home-text">
              На протяжении программы развивается один проект. Например, оформление и оплата заказа;
              тема может быть другой и выбирается под ученика. Документация растёт постепенно — от
              потребности и границ до API, интеграций и архитектуры.
            </p>
            <div className="home-cards home-steps">
              {PROJECT_STEPS.map((step) => (
                <div key={step.title} className="home-card">
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="home-section">
            <h2 className="home-section-title">Пробные собеседования и обратная связь</h2>
            <p className="home-text">
              Пробное собеседование — репетиция настоящего: ментор задаёт вопросы и даёт кейсы, как
              на техническом интервью, а после встречи подробно разбирает ответы и показывает, что
              подтянуть.
            </p>
            <div className="home-cards home-steps">
              {MOCK_INTERVIEWS.map((item) => (
                <div key={item.when} className="home-card">
                  <span className="home-kicker">{item.when}</span>
                  <h3>Что проверяем</h3>
                  <p>{item.checks}</p>
                  <p>{item.result}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="home-section">
            <h2 className="home-section-title">Как устроена программа</h2>
            <p className="home-text">
              Работа над каждым этапом: теория, отдельные упражнения, развитие проекта, разбор с
              ментором, доработка и проверка результата. В начале определяем текущий уровень, цель
              обучения и доступное время; переход к следующему этапу опирается на результат работы,
              а не только на просмотр материалов.
            </p>
          </section>

          <section className="home-author">
            <span className="home-kicker">Автор и ментор</span>
            <p>
              Системный аналитик с более чем 5 годами работы в больших компаниях — СберТех и Яндекс.
              Программа выросла из рабочей практики: требования, спецификации, контракты, модели и
              архитектурные решения, которые защищают в реальных командах.
            </p>
          </section>

          <section className="home-cta">
            <h2>Начните обучение</h2>
            <p className="home-text">
              Уроки и материалы открываются ученикам после входа. Начните с первого этапа — или
              вернитесь к программе курса выше на странице.
            </p>
            <div className="home-actions">
              {firstChapter ? (
                <Link className="btn primary" href={firstChapter.href}>
                  Начать обучение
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
