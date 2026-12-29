import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ChapterView from '@/components/ChapterView';
import { getAllChapters, getChapter, getCourseByPrefix, getCourses } from '@/lib/content';

interface PageProps {
  params: Promise<{ course: string; part: string; slug: string }>;
  searchParams: Promise<{ start?: string }>;
}

export const dynamic = 'force-dynamic';

export function generateStaticParams() {
  return getCourses()
    .filter((course) => course.prefix)
    .flatMap((course) =>
      getAllChapters(course.dir).map((chapter) => ({
        course: course.prefix,
        part: chapter.partDir,
        slug: chapter.slug,
      })),
    );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { course: prefix, part, slug } = await params;
  const course = getCourseByPrefix(prefix);
  const data = course ? getChapter(part, slug, course.prefix) : null;

  return {
    title: data ? data.chapter.title : 'Глава не найдена',
    description: data ? data.chapter.partTitle : undefined,
  };
}

export default async function CourseChapterPage({ params, searchParams }: PageProps) {
  const { course: prefix, part, slug } = await params;
  const course = getCourseByPrefix(prefix);

  if (!course || !course.prefix) notFound();

  const data = getChapter(part, slug, course.prefix);
  if (!data || data.course.dir !== course.dir) notFound();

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
