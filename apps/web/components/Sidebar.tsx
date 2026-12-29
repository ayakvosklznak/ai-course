import Link from 'next/link';
import { courseHomeHref, type CourseNode } from '@/lib/content';
import { STATUS_LABELS } from '@/lib/labels';

export default function Sidebar({
  course,
  activeHref,
}: {
  course: CourseNode;
  activeHref?: string;
}) {
  const activePart = course.parts.find((part) =>
    part.chapters.some((chapter) => chapter.href === activeHref),
  );

  return (
    <aside className="sidebar">
      <Link href={courseHomeHref(course)} className="sidebar-home">
        ← Главная
      </Link>

      <div className="nav-course-title">{course.title}</div>
      <span className="nav-course-kind">{STATUS_LABELS[course.status] ?? course.status}</span>

      {course.parts.map((part) => {
        const open = activePart ? part.dir === activePart.dir : false;

        return (
          <details key={part.dir} className="nav-part" open={open}>
            <summary>
              <span>{part.title}</span>
              <span className="nav-part-chevron" aria-hidden="true">
                ›
              </span>
            </summary>
            <div className="nav-chapters">
              {part.chapters.map((chapter) => (
                <Link
                  key={chapter.href}
                  href={chapter.href}
                  className="nav-item"
                  aria-current={chapter.href === activeHref ? 'page' : undefined}
                >
                  {chapter.title}
                </Link>
              ))}
            </div>
          </details>
        );
      })}
    </aside>
  );
}
