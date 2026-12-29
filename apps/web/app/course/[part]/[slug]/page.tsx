import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ChapterView from '@/components/ChapterView';
import { getAllChapters, getChapter, getFirstCourse } from '@/lib/content';

interface PageProps {
  params: Promise<{ part: string; slug: string }>;
  searchParams: Promise<{ start?: string }>;
}

export const dynamic = 'force-dynamic';

export function generateStaticParams() {
  const course = getFirstCourse();
  if (!course) return [];
  return getAllChapters(course.dir).map((chapter) => ({
    part: chapter.partDir,
    slug: chapter.slug,
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { part, slug } = await params;
  const data = getChapter(part, slug);

  return {
    title: data ? data.chapter.title : 'Глава не найдена',
    description: data ? data.chapter.partTitle : undefined,
  };
}

export default async function ChapterPage({ params, searchParams }: PageProps) {
  const { part, slug } = await params;
  const data = getChapter(part, slug);

  if (!data) notFound();

  const { start } = await searchParams;

  return (
    <ChapterView
      course={data.course}
      chapter={data.chapter}
      prev={data.prev}
      next={data.next}
      body={data.body}
      started={start === '1'}
    />
  );
}
