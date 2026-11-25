import { marked } from 'marked';

export interface Heading {
  id: string;
  level: number;
  text: string;
}

export interface RenderedMarkdown {
  html: string;
  headings: Heading[];
}

export interface RenderOptions {
  resolveHref?: (href: string) => LinkResolution;
}

export type LinkResolution =
  | { kind: 'keep' }
  | { kind: 'href'; href: string }
  | { kind: 'text-only' };

marked.setOptions({ gfm: true, breaks: false });

function slugify(text: string): string {
  return text
    .replace(/<[^>]+>/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
}

function calloutTone(lead: string): 'danger' | 'warn' | 'tip' | 'info' {
  if (/ошибк|проблем|опасн|нельзя|запрещ/i.test(lead)) return 'danger';
  if (/важно|внимание|осторожно|риск/i.test(lead)) return 'warn';
  if (/совет|подсказк|лайфхак|рекоменд/i.test(lead)) return 'tip';
  return 'info';
}

export function renderMarkdown(markdown: string, options: RenderOptions = {}): RenderedMarkdown {
  let html = marked.parse(markdown, { async: false });

  html = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_all, level: string, inner: string) => {
    return `<h${level} id="${slugify(inner)}">${inner}</h${level}>`;
  });

  html = html.replace(/<blockquote>\s*<p><strong>([^<]{1,80})<\/strong>/g, (_all, lead: string) => {
    return `<blockquote class="callout callout-${calloutTone(lead)}"><p><strong>${lead}</strong>`;
  });

  // Пункты чек-листов в тексте курса — не форма, а список: вместо выключенного
  // чекбокса ставим тире, чтобы читатель не пытался его нажать.
  html = html.replace(
    /<input(?=[^>]*type="checkbox")[^>]*>/g,
    (input: string) =>
      `<span class="task-dash${input.includes('checked') ? ' is-done' : ''}" aria-hidden="true">${input.includes('checked') ? '✓' : '—'}</span>`,
  );

  if (options.resolveHref) {
    const resolveHref = options.resolveHref;
    html = html.replace(
      /<a href="([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g,
      (_all, href: string, attrs: string, inner: string) => {
        const resolution = resolveHref(href);
        if (resolution.kind === 'keep') return `<a href="${href}"${attrs}>${inner}</a>`;
        if (resolution.kind === 'text-only') return inner;
        return `<a href="${resolution.href}"${attrs}>${inner}</a>`;
      },
    );
  }

  html = html.replace(
    /<pre><code( class="language-([\w-]+)")?>([\s\S]*?)<\/code><\/pre>/g,
    (_all, classAttr: string | undefined, lang: string | undefined, code: string) => {
      const label = lang ?? 'text';
      return [
        '<div class="code-block">',
        '<div class="code-head">',
        `<span class="code-lang">${label}</span>`,
        '<button class="copy" type="button">копировать</button>',
        '</div>',
        `<pre><code${classAttr ?? ''}>${code}</code></pre>`,
        '</div>',
      ].join('');
    },
  );

  const headings: Heading[] = [];
  for (const match of html.matchAll(/<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g)) {
    headings.push({
      level: Number(match[1]),
      id: match[2],
      text: match[3].replace(/<[^>]+>/g, ''),
    });
  }

  return { html, headings };
}

/** Разметка внутри строки: подсказки квиза, варианты ответов, пояснения. */
export function renderInlineMarkdown(markdown: string): string {
  return marked.parseInline(markdown, { async: false });
}

export function markdownToPlainText(markdown: string): string {
  return markdown
    .replace(/```quiz-key[\s\S]*?```/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[*_~]/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
