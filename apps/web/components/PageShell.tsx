import type { ReactNode } from 'react';
import type { CourseNode } from '@/lib/content';
import Sidebar from './Sidebar';

export default function PageShell({
  course,
  activeHref,
  home = false,
  children,
}: {
  course: CourseNode;
  activeHref?: string;
  home?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="layout">
      <Sidebar course={course} activeHref={activeHref} home={home} />
      {children}
    </div>
  );
}
