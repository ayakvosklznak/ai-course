import { NextResponse } from 'next/server';
import { getAllChapters, getChapterBody } from '@/lib/content';
import { markdownToPlainText } from '@/lib/markdown';

interface IndexEntry {
  title: string;
  partTitle: string;
  href: string;
  text: string;
}

let indexCache: IndexEntry[] | null = null;

function getIndex(): IndexEntry[] {
  if (indexCache) return indexCache;

  indexCache = getAllChapters().map((chapter) => ({
    title: chapter.title,
    partTitle: chapter.partTitle,
    href: chapter.href,
    text: markdownToPlainText(getChapterBody(chapter)),
  }));

  return indexCache;
}

export function GET(request: Request) {
  const query = (new URL(request.url).searchParams.get('q') ?? '').trim().toLowerCase();

  if (query.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const results = [];

  for (const entry of getIndex()) {
    const haystack = `${entry.title} ${entry.text}`;
    const at = haystack.toLowerCase().indexOf(query);
    if (at === -1) continue;

    const start = Math.max(0, at - 60);
    const end = Math.min(haystack.length, at + query.length + 90);

    results.push({
      title: entry.title,
      partTitle: entry.partTitle,
      href: entry.href,
      before: (start > 0 ? '…' : '') + haystack.slice(start, at),
      match: haystack.slice(at, at + query.length),
      after: haystack.slice(at + query.length, end) + (end < haystack.length ? '…' : ''),
    });

    if (results.length >= 8) break;
  }

  return NextResponse.json({ results });
}
