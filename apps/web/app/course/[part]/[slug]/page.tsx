import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import ArticleEnhancer from '@/components/ArticleEnhancer';
import PageShell from '@/components/PageShell';
import QuizForm from '@/components/QuizForm';
import QuizResult from '@/components/QuizResult';
import QuizTracker from '@/components/QuizTracker';
import { contentAccess, isFreeChapter } from '@/lib/access';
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
import {
  getQuiz,
  getQuizForChapter,
  getQuizzes,
  isQuizChapter,
  MAX_ATTEMPTS,
  type Quiz,
} from '@/lib/quiz';
import { listAttempts, studentProgress } from '@/lib/quiz-attempts';
import { questionViews, resultView } from '@/lib/quiz-view';

interface PageProps {
  params: Promise<{ part: string; slug: string }>;
  searchParams: Promise<{ start?: string }>;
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

function chapterHrefOf(course: CourseNode, chapter: ChapterNode, quiz: Quiz): string {  const chapters = course.parts.flatMap((part) => part.chapters);
  const source = chapters.find(
    (item) => Number.isFinite(item.number) && item.number === quiz.chapterNumber,
  );

  return source?.href ?? chapter.href;
}

function isTrackerChapter(chapter: ChapterNode): boolean {
  return chapter.partDir === 'assessments' && chapter.slug === 'progress-tracker';
}

async function TrackerArticle({ body, partDir }: { body: string; partDir: string }) {
  const user = await getCurrentUser();
  const quizzes = getQuizzes()
    .slice()
    .sort((a, b) => (a.chapterNumber ?? 99) - (b.chapterNumber ?? 99));
  const progress = user ? await studentProgress(user.id) : new Map();

  const introEnd = body.indexOf('## Результаты');
  const rulesStart = body.indexOf('## Правила');
  const intro = renderMarkdown(introEnd === -1 ? body : body.slice(0, introEnd), {
    resolveHref: (href) => resolveContentHref(partDir, href),
  });
  const rules =
    rulesStart === -1
      ? null
      : renderMarkdown(body.slice(rulesStart), {
          resolveHref: (href) => resolveContentHref(partDir, href),
        });

  return (
    <main className="content">
      <article className="prose">
        <h1>Трекер прохождения квизов</h1>
        <div dangerouslySetInnerHTML={{ __html: intro.html }} />

        <h2 id="результаты">Результаты</h2>
        <QuizTracker
          loggedIn={Boolean(user)}
          progress={progress}
          quizzes={quizzes.map((quiz) => ({
            slug: quiz.slug,
            title: quiz.title,
            chapterNumber: quiz.chapterNumber,
            href: quiz.href,
            questions: quiz.questions.length,
          }))}
        />

        {rules ? <div dangerouslySetInnerHTML={{ __html: rules.html }} /> : null}
      </article>
    </main>
  );
}

function AccessNote({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="quiz-locked">
      <h2>{title}</h2>
      <p>{children}</p>
    </section>
  );
}

async function QuizBody({
  quiz,
  course,
  started,
}: {
  quiz: Quiz;
  course: CourseNode;
  started: boolean;
}) {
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
  const canRetry = attempts.length < MAX_ATTEMPTS;
  const nextAttemptNumber = attempts.length + 1;

  // Пока ученик не нажал «Пройти заново», показываем только результат: сначала разбор
  // своих ошибок, и лишь по кнопке — форма следующей попытки.
  if (!last || (started && canRetry)) {
    return (
      <>
        {last ? (
          <p className="quiz-note">
            <Link href={quiz.href}>Вернуться к результату прошлой попытки</Link>
          </p>
        ) : null}

        <QuizForm
          slug={quiz.slug}
          attemptNumber={nextAttemptNumber}
          attemptsTotal={MAX_ATTEMPTS}
          questions={questions}
        />
      </>
    );
  }

  return (
    <>
      <QuizResult result={resultView(quiz, last)} questions={questions} />

      {!last.revealed ? (
        <p className="quiz-note">
          {canRetry
            ? `Разбор с правильными ответами откроется, когда вы используете все ${MAX_ATTEMPTS} попытки.`
            : 'Разбор с правильными ответами появится, когда проверят открытый ответ.'}
        </p>
      ) : null}

      {canRetry ? (
        <div className="quiz-footer">
          <Link className="btn primary" href={`${quiz.href}?start=1`}>
            Пройти заново (попытка {nextAttemptNumber} из {MAX_ATTEMPTS})
          </Link>
        </div>
      ) : (
        <p className="quiz-note">
          Все {MAX_ATTEMPTS} попытки использованы
          {last.revealed ? ': выше разбор ответов' : ''}.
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
  started,
}: {
  quiz: Quiz;
  course: CourseNode;
  chapter: ChapterNode;
  prev: ChapterNode | null;
  next: ChapterNode | null;
  started: boolean;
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
            <QuizBody quiz={quiz} course={course} started={started} />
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

export default async function ChapterPage({ params, searchParams }: PageProps) {
  const { part, slug } = await params;
  const data = getChapter(part, slug);

  if (!data) notFound();

  const { course, chapter, prev, next, body } = data;
  const quiz = isQuizChapter(chapter) ? getQuiz(chapter.slug) : null;

  if (isTrackerChapter(chapter)) {
    return (
      <PageShell course={course} activeHref={chapter.href}>
        <TrackerArticle body={body} partDir={chapter.partDir} />
      </PageShell>
    );
  }

  if (quiz) {
    const { start } = await searchParams;

    return (
      <PageShell course={course} activeHref={chapter.href}>
        <QuizArticle
          quiz={quiz}
          course={course}
          chapter={chapter}
          prev={prev}
          next={next}
          started={start === '1'}
        />
      </PageShell>
    );
  }

  const free = isFreeChapter(chapter.partDir, chapter.slug);
  const reader = free ? null : await getCurrentUser();
  const entitled =
    reader && !isStaff(reader) ? await hasActiveEntitlement(reader.id, course.dir) : false;
  const access = contentAccess(reader, free, entitled);

  if (access === 'login') redirect(`/login?next=${encodeURIComponent(chapter.href)}`);

  if (access === 'deny') {
    return (
      <PageShell course={course} activeHref={chapter.href}>
        <main className="content">
          <article className="prose">
            <h1>{chapter.title}</h1>
            <AccessNote title="Доступ к материалу не действует">
              Материал открыт участникам с действующим доступом к курсу. Если вы оплатили курс —
              сообщите администратору свой логин <strong>{reader?.login}</strong>, и он откроет
              доступ. Свои доступы можно посмотреть на странице{' '}
              <Link href="/me">«Мои доступы»</Link>.
            </AccessNote>
          </article>
        </main>
        <aside className="outline" aria-label="На этой странице" />
        <ArticleEnhancer />
      </PageShell>
    );
  }

  const { html, headings } = renderMarkdown(body, {
    resolveHref: (href) => resolveContentHref(chapter.partDir, href),
  });
  const chapterQuiz = getQuizForChapter(chapter.number);

  return (
    <PageShell course={course} activeHref={chapter.href}>
      <main className="content">
        <article className="prose">
          <h1>{chapter.title}</h1>
          <div dangerouslySetInnerHTML={{ __html: html }} />
        </article>

        {chapterQuiz ? (
          <Link className="chapter-quiz" href={chapterQuiz.href}>
            <span className="chapter-quiz-text">
              <span className="chapter-quiz-kicker">Проверка после главы</span>
              <span className="chapter-quiz-title">
                Пройти квиз к главе {chapterQuiz.chapterNumber}
              </span>
              <span className="chapter-quiz-meta">
                {chapterQuiz.questions.length} вопросов · 3 попытки · разбор ошибок
              </span>
            </span>
            <span className="chapter-quiz-arrow" aria-hidden="true">
              →
            </span>
          </Link>
        ) : null}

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
