import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import CourseLanding from '@/components/CourseLanding';
import { getCourseByPrefix, getCourses } from '@/lib/content';

interface PageProps {
  params: Promise<{ course: string }>;
}

export function generateStaticParams() {
  return getCourses()
    .filter((course) => course.prefix)
    .map((course) => ({ course: course.prefix }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { course: prefix } = await params;
  const course = getCourseByPrefix(prefix);

  return {
    title: course ? course.title : 'Курс не найден',
    description: course ? course.navTitle : undefined,
  };
}

export default async function CourseHomePage({ params }: PageProps) {
  const { course: prefix } = await params;
  const course = getCourseByPrefix(prefix);

  if (!course || !course.prefix) notFound();

  return <CourseLanding course={course} />;
}
