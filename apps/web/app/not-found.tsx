import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="content">
      <div className="home">
        <div className="home-eyebrow">404</div>
        <h1>Страница не найдена</h1>
        <p className="home-lead">
          Такого материала в курсе нет — возможно, ссылка устарела или глава ещё не опубликована.
        </p>
        <div className="home-actions">
          <Link className="btn primary" href="/">
            К содержанию курса
          </Link>
        </div>
      </div>
    </main>
  );
}
