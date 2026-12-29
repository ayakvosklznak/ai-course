import { notFound, redirect } from 'next/navigation';
import { getCourseByPrefix } from '@/lib/content';

interface PageProps {
  params: Promise<{ course: string }>;
}

export default async function CourseProgramPage({ params }: PageProps) {
  const { course: prefix } = await params;
  const course = getCourseByPrefix(prefix);

  if (!course || !course.prefix) notFound();

  redirect(`/${course.prefix}#program`);
}
