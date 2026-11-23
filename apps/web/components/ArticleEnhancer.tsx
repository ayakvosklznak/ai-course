'use client';

import { useEffect } from 'react';

async function copyCode(pre: HTMLElement, button: HTMLButtonElement) {
  try {
    await navigator.clipboard.writeText(pre.innerText);
    button.textContent = 'скопировано';
  } catch {
    button.textContent = 'не удалось';
  }

  setTimeout(() => {
    button.textContent = 'копировать';
  }, 1400);
}

export default function ArticleEnhancer() {
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target as HTMLElement | null;

      if (target?.closest('.sidebar a')) {
        document.body.classList.remove('nav-open');
        return;
      }

      const button = target?.closest('.copy') as HTMLButtonElement | null;
      if (!button) return;

      const pre = button.closest('.code-block')?.querySelector('pre');
      if (pre) void copyCode(pre, button);
    }

    document.addEventListener('click', onClick);

    const headings = Array.from(document.querySelectorAll<HTMLElement>('.prose h2, .prose h3'));
    const links = Array.from(document.querySelectorAll<HTMLElement>('.outline-item'));

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.id;
          for (const link of links) {
            link.classList.toggle('is-active', link.getAttribute('href') === `#${id}`);
          }
        }
      },
      { rootMargin: '-10% 0px -75% 0px' },
    );

    for (const heading of headings) observer.observe(heading);

    return () => {
      document.removeEventListener('click', onClick);
      observer.disconnect();
    };
  }, []);

  return null;
}
