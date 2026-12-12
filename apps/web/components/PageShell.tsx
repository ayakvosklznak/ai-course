import type { ReactNode } from 'react';
import type { CourseNode } from '@/lib/content';
import Sidebar from './Sidebar';

export default function PageShell({
  course,
  activeHref,
  landing = false,
  children,
}: {
  course: CourseNode;
  activeHref?: string;
  landing?: boolean;
  children: ReactNode;
}) {
  if (landing) {
    return <div className="layout layout-landing">{children}</div>;
  }

  return (
    <div className="layout">
      <Sidebar course={course} activeHref={activeHref} />
      {children}
    </div>
  );
}
