import type { ReactNode } from 'react';
import type { CourseNode } from '@/lib/content';
import Sidebar from './Sidebar';

export default function PageShell({
  course,
  activeHref,
  children,
}: {
  course: CourseNode;
  activeHref?: string;
  children: ReactNode;
}) {
  return (
    <div className="layout">
      <Sidebar course={course} activeHref={activeHref} />
      {children}
    </div>
  );
}
