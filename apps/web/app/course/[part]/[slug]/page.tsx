import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ArticleEnhancer from '@/components/ArticleEnhancer';
import PageShell from '@/components/PageShell';
import { getAllChapters, getChapter, resolveContentHref } from '@/lib/content';
import { renderMarkdown } from '@/lib/markdown';

interface PageProps {
  params: Promise<{ part: string; slug: string }>;
}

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

export default async function ChapterPage({ params }: PageProps) {
  const { part, slug } = await params;
  const data = getChapter(part, slug);

  if (!data) notFound();

  const { course, chapter, prev, next, body } = data;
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
