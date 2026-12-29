'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export interface SearchHit {
  title: string;
  partTitle: string;
  href: string;
  before: string;
  match: string;
  after: string;
}

interface SearchState {
  term: string;
  items: SearchHit[];
}

interface SessionUser {
  login: string;
  role: 'STUDENT' | 'ADMIN' | 'OWNER';
  mustChangePassword: boolean;
}

export interface CourseTab {
  key: string;
  title: string;
  shortTitle: string;
  href: string;
}

function findActiveCourse(pathname: string, courses: CourseTab[]): CourseTab | null {
  const prefixed = courses
    .filter((course) => course.href !== '/')
    .sort((a, b) => b.href.length - a.href.length)
    .find((course) => pathname === course.href || pathname.startsWith(`${course.href}/`));

  return prefixed ?? courses.find((course) => course.href === '/') ?? courses[0] ?? null;
}

export default function Topbar({ brand, courses }: { brand: string; courses: CourseTab[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<SearchState | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const activeCourse = findActiveCourse(pathname, courses);
  const onCourseHome = activeCourse !== null && pathname === activeCourse.href;
  const onCourse = activeCourse !== null && (
    pathname === activeCourse.href ||
    pathname.startsWith(`${activeCourse.href === '/' ? '' : activeCourse.href}/course/`) ||
    pathname === `${activeCourse.href === '/' ? '' : activeCourse.href}/program`
  );

  useEffect(() => {
    let cancelled = false;

    fetch('/api/auth/me')
      .then((response) => (response.ok ? response.json() : { user: null }))
      .then((data: { user: SessionUser | null }) => {
        if (!cancelled) setUser(data.user);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function scheduleSearch(next: string) {
    setTerm(next);
    if (timerRef.current) clearTimeout(timerRef.current);

    if (next.trim().length < 2) {
      setResults(null);
      return;
    }

    timerRef.current = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(next.trim())}`);
        const data = (await response.json()) as { results?: SearchHit[] };
        setResults({ term: next, items: data.results ?? [] });
      } catch {
        setResults({ term: next, items: [] });
      }
    }, 200);
  }

  function openFirstHit() {
    const first = results?.items[0];
    if (first) router.push(first.href);
  }

  function closeResults() {
    setResults(null);
    setTerm('');
  }

  function toggleTheme() {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
  }

  function toggleNav() {
    document.body.classList.toggle('nav-open');
  }

  const showResults = results !== null && results.term === term && term.trim().length >= 2;

  return (
    <header className="topbar">
      {onCourseHome ? null : (
        <button
          className="icon-btn burger"
          type="button"
          onClick={toggleNav}
          aria-label="Содержание курса"
        >
          ☰
        </button>
      )}

      <Link href="/" className="brand">
        {brand}
      </Link>

      <nav className="topbar-nav" aria-label="Разделы курса">
        {courses.map((course) => (
          <Link
            key={course.key}
            href={course.href}
            className="topbar-tab"
            aria-current={onCourse && activeCourse?.key === course.key ? 'page' : undefined}
          >
            <span className="topbar-tab-full">{course.title}</span>
            <span className="topbar-tab-short">{course.shortTitle}</span>
          </Link>
        ))}
      </nav>

      <div className="search-wrap">
        <input
          className="search"
          type="search"
          value={term}
          placeholder="Поиск по курсу…"
          aria-label="Поиск по курсу"
          onChange={(event) => scheduleSearch(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') openFirstHit();
            if (event.key === 'Escape') closeResults();
          }}
        />

        {showResults ? (
          <div className="search-results">
            {results.items.length === 0 ? (
              <div className="search-empty">Ничего не найдено. Попробуйте другое слово.</div>
            ) : (
              results.items.map((hit) => (
                <Link
                  key={hit.href + hit.match}
                  href={hit.href}
                  className="search-result"
                  onClick={closeResults}
                >
                  <span className="search-result-part">{hit.partTitle}</span>
                  <span className="search-result-title">{hit.title}</span>
                  <span className="search-result-snippet">
                    {hit.before}
                    <mark>{hit.match}</mark>
                    {hit.after}
                  </span>
                </Link>
              ))
            )}
          </div>
        ) : null}
      </div>

      <div className="topbar-actions">
        {user ? (
          user.mustChangePassword ? (
            <Link className="auth-user" href="/change-password">
              <strong>{user.login}</strong> · сменить пароль
            </Link>
          ) : (
            <>
              <Link className="auth-user" href="/me">
                <strong>{user.login}</strong>
              </Link>
              {user.role !== 'STUDENT' ? (
                <>
                  <Link className="auth-user" href="/admin/access">
                    Доступы
                  </Link>
                  <Link className="auth-user" href="/admin/quizzes">
                    Квизы
                  </Link>
                </>
              ) : null}
              <form action="/api/auth/logout" method="post">
                <button className="auth-logout" type="submit">
                  Выйти
                </button>
              </form>
            </>
          )
        ) : (
          <Link className="auth-user" href="/login">
            Войти
          </Link>
        )}

        <button
          className="icon-btn theme-toggle"
          type="button"
          onClick={toggleTheme}
          aria-label="Сменить тему"
        >
          <span className="icon-moon" aria-hidden="true">
            ◐
          </span>
          <span className="icon-sun" aria-hidden="true">
            ☀
          </span>
        </button>
      </div>
    </header>
  );
}
