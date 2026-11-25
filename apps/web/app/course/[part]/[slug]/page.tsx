import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ArticleEnhancer from '@/components/ArticleEnhancer';
import PageShell from '@/components/PageShell';
import QuizForm from '@/components/QuizForm';
import QuizResult from '@/components/QuizResult';
import { getCurrentUser, isStaff } from '@/lib/auth';
import {
  getAllChapters,
  getChapter,
  resolveContentHref,
  type ChapterNode,
  type CourseNode,
} from '@/lib/content';
import { hasActiveEntitlement } from '@/lib/entitlements';
import { renderMarkdown } from '@/lib/markdown';
import { getQuiz, isQuizChapter, MAX_ATTEMPTS, type Quiz } from '@/lib/quiz';
import { listAttempts } from '@/lib/quiz-attempts';
import { questionViews, resultView } from '@/lib/quiz-view';

interface PageProps {
  params: Promise<{ part: string; slug: string }>;
}

export const dynamic = 'force-dynamic';

export function generateStaticParams() {
  return getAllChapters().map((chapter) => ({ part: chapter.partDir, slug: chapter.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { part, slug } = await params;
  const data = getChapter(part, slug);

  return {
    title: data ? data.chapter.title : 'Глава не найдена',
    description: data ? data.chapter.partTitle : undefined,
  };
}

function chapterHrefOf(course: CourseNode, chapter: ChapterNode, quiz: Quiz): string {
  const chapters = course.parts.flatMap((part) => part.chapters);
  const source = chapters.find(
    (item) => Number.isFinite(item.number) && item.number === quiz.chapterNumber,
  );

  return source?.href ?? chapter.href;
}

function AccessNote({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="quiz-locked">
      <h2>{title}</h2>
      <p>{children}</p>
    </section>
  );
}

async function QuizBody({ quiz, course }: { quiz: Quiz; course: CourseNode }) {
  const questions = questionViews(quiz);
  const user = await getCurrentUser();

  if (!user) {
    return (
      <AccessNote title="Квиз доступен участникам курса">
        Войдите под своей учётной записью, чтобы пройти квиз и сохранить результат. Если доступа
        ещё нет — его выдаёт администратор после оплаты.
        <span className="quiz-actions">
          <Link className="btn primary" href={`/login?next=${encodeURIComponent(quiz.href)}`}>
            Войти
          </Link>
          <Link className="btn" href="/register">
            Зарегистрироваться
          </Link>
        </span>
      </AccessNote>
    );
  }

  if (!isStaff(user) && !(await hasActiveEntitlement(user.id, course.dir))) {
    return (
      <AccessNote title="Доступ к курсу не действует">
        Квизы открыты участникам с действующим доступом. Если вы оплатили курс — сообщите
        администратору свой логин <strong>{user.login}</strong>, и он откроет доступ. Свои доступы
        можно посмотреть на странице <Link href="/me">«Мои доступы»</Link>.
      </AccessNote>
    );
  }

  const attempts = await listAttempts(user.id, quiz.slug);
  const last = attempts[attempts.length - 1];

  return (
    <>
      {last ? (
        <div className="quiz-previous">
          <QuizResult result={resultView(quiz, last)} questions={questions} />
          {!last.revealed ? (
            <p className="quiz-note">
              {last.pendingCount > 0
                ? 'Разбор с правильными ответами откроется после проверки открытого ответа и исчерпания попыток.'
                : `Разбор с правильными ответами откроется, когда вы используете все ${MAX_ATTEMPTS} попытки.`}
            </p>
          ) : null}
        </div>
      ) : null}

      {attempts.length < MAX_ATTEMPTS ? (
        <QuizForm
          slug={quiz.slug}
          attemptNumber={attempts.length + 1}
          attemptsTotal={MAX_ATTEMPTS}
          questions={questions}
        />
      ) : (
        <p className="quiz-note">
          Все {MAX_ATTEMPTS} попытки использованы. Показан результат последней попытки
          {last?.revealed ? ' и разбор ответов' : ''}.
        </p>
      )}
    </>
  );
}

function QuizArticle({
  quiz,
  course,
  chapter,
  prev,
  next,
}: {
  quiz: Quiz;
  course: CourseNode;
  chapter: ChapterNode;
  prev: ChapterNode | null;
  next: ChapterNode | null;
}) {
  const intro = renderMarkdown(quiz.intro, {
    resolveHref: (href) => resolveContentHref(chapter.partDir, href),
  });
  const scale = renderMarkdown(quiz.scale);

  return (
    <>
      <main className="content">
        <article className="prose">
          <h1>{quiz.title}</h1>
          <div dangerouslySetInnerHTML={{ __html: intro.html }} />

          <h2 id="вопросы">Вопросы</h2>
          <div className="quiz-body">
            <QuizBody quiz={quiz} course={course} />
          </div>

          <div className="quiz-scale" dangerouslySetInnerHTML={{ __html: scale.html }} />

          <p className="quiz-note">
            <Link href={chapterHrefOf(course, chapter, quiz)}>
              Вернуться к главе {quiz.chapterNumber ?? ''}
            </Link>
          </p>
        </article>

        <nav className="chapter-nav" aria-label="Соседние материалы">
          {prev ? (
            <Link href={prev.href}>
              <span>← Предыдущий</span>
              {prev.title}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={next.href} className="next">
              <span>Следующий →</span>
              {next.title}
            </Link>
          ) : null}
        </nav>
      </main>

      <aside className="outline" aria-label="На этой странице">
        <div className="outline-title">На этой странице</div>
        <a className="outline-item" href="#вопросы">
          Вопросы
        </a>
        {scale.headings.map((heading) => (
          <a key={heading.id} className="outline-item" data-level={heading.level} href={`#${heading.id}`}>
            {heading.text}
          </a>
        ))}
      </aside>

      <ArticleEnhancer />
    </>
  );
}

export default async function ChapterPage({ params }: PageProps) {
  const { part, slug } = await params;
  const data = getChapter(part, slug);

  if (!data) notFound();

  const { course, chapter, prev, next, body } = data;
  const quiz = isQuizChapter(chapter) ? getQuiz(chapter.slug) : null;

  if (quiz) {
    return (
      <PageShell course={course} activeHref={chapter.href}>
        <QuizArticle quiz={quiz} course={course} chapter={chapter} prev={prev} next={next} />
      </PageShell>
    );
  }

  const { html, headings } = renderMarkdown(body, {
    resolveHref: (href) => resolveContentHref(chapter.partDir, href),
  });

  return (
    <PageShell course={course} activeHref={chapter.href}>
      <main className="content">
        <article className="prose">
          <h1>{chapter.title}</h1>
          <div dangerouslySetInnerHTML={{ __html: html }} />
        </article>

        <nav className="chapter-nav" aria-label="Соседние материалы">
          {prev ? (
            <Link href={prev.href}>
              <span>← Предыдущий</span>
              {prev.title}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={next.href} className="next">
              <span>Следующий →</span>
              {next.title}
            </Link>
          ) : null}
        </nav>
      </main>

      <aside className="outline" aria-label="На этой странице">
        <div className="outline-title">На этой странице</div>
        {headings.map((heading) => (
          <a
            key={heading.id}
            className="outline-item"
            data-level={heading.level}
            href={`#${heading.id}`}
          >
            {heading.text}
          </a>
        ))}
      </aside>

      <ArticleEnhancer />
    </PageShell>
  );
}
