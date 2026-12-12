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

export default function Topbar({ brand, homeHref }: { brand: string; homeHref: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<SearchState | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);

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
      {pathname === homeHref ? null : (
        <button
          className="icon-btn burger"
          type="button"
          onClick={toggleNav}
          aria-label="Содержание курса"
        >
          ☰
        </button>
      )}

      <Link href={homeHref} className="brand">
        {brand}
      </Link>

      <nav className="topbar-nav" aria-label="Разделы курса">
        <Link
          href="/program"
          className="topbar-tab"
          aria-current={pathname === '/program' ? 'page' : undefined}
        >
          <span className="topbar-tab-full">Программа курса</span>
          <span className="topbar-tab-short">Программа</span>
        </Link>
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
