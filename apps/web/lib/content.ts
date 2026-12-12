import fs from 'node:fs';
import path from 'node:path';
import type { LinkResolution } from './markdown';

/**
 * Продукты, которые сайт показывает. Всё остальное в `content/` игнорируется:
 * черновики и будущие издания не попадают в навигацию, на главную и в поиск.
 * Основной продукт — обобщённый курс; базовое издание для аналитиков скрыто.
 */
export const VISIBLE_COURSES = ['course-unified'];

/**
 * Материалы, которые не показываются читателю: авторские заготовки с
 * плейсхолдерами. Путь считается от каталога курса, без `.md`.
 */
const HIDDEN_PAGES = ['assessments/quiz-template'];

export interface FrontMatter {
  [key: string]: string;
}

export interface ChapterNode {
  slug: string;
  title: string;
  order: number;
  number: number;
  kind: string;
  href: string;
  relPath: string;
  filePath: string;
  partDir: string;
  partTitle: string;
  partNumber: string;
  courseDir: string;
}

export interface PartNode {
  dir: string;
  title: string;
  order: number;
  number: string;
  isAppendix: boolean;
  chapters: ChapterNode[];
}

export interface CourseNode {
  dir: string;
  title: string;
  status: string;
  parts: PartNode[];
}

export function parseFrontMatter(raw: string): { data: FrontMatter; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { data: {}, body: raw };

  const data: FrontMatter = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!kv) continue;
    let value = kv[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    data[kv[1]] = value;
  }

  return { data, body: raw.slice(match[0].length) };
}

let contentRootCache: string | null = null;

function contentRoot(): string {
  if (contentRootCache) return contentRootCache;

  let dir = process.cwd();
  for (let depth = 0; depth < 6; depth += 1) {
    const candidate = path.join(dir, 'content', 'course');
    if (fs.existsSync(candidate)) {
      contentRootCache = path.join(dir, 'content');
      return contentRootCache;
    }
    dir = path.dirname(dir);
  }

  throw new Error('Не найден каталог content/course — запустите приложение из репозитория курса');
}

function readFile(filePath: string): string {
  return fs.readFileSync(filePath, 'utf8');
}

function partNumberFromDir(dir: string): string {
  const match = dir.match(/(\d+)/);
  return match ? match[1] : '';
}

function orderOf(data: FrontMatter, fallback: number): number {
  const raw = data.order ?? data.chapter;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function firstHeading(body: string): string | null {
  const match = body.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : null;
}

/** Заголовок из первого `#` без плейсхолдеров вида `<номер>` и висящих разделителей. */
function titleFromHeading(body: string): string | null {
  const heading = firstHeading(body);
  if (!heading) return null;

  const cleaned = heading
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[\s:—–-]+$/, '')
    .trim();

  return cleaned.length > 0 ? cleaned : null;
}

function titleFromSlug(slug: string): string {
  const words = slug.replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function readCourse(courseDir: string): CourseNode | null {
  const root = path.join(contentRoot(), courseDir);
  const courseIndexPath = path.join(root, 'index.md');
  if (!fs.existsSync(courseIndexPath)) return null;

  const courseIndex = parseFrontMatter(readFile(courseIndexPath));
  const parts: PartNode[] = [];

  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;

    const partDirPath = path.join(root, entry.name);
    const partIndexPath = ['index.md', 'README.md']
      .map((name) => path.join(partDirPath, name))
      .find((candidate) => fs.existsSync(candidate));
    const partData = partIndexPath
      ? parseFrontMatter(readFile(partIndexPath)).data
      : {};

    const partNumber = partNumberFromDir(entry.name);
    const partTitle = partData.title ?? entry.name;
    const chapters: ChapterNode[] = [];
    const isAppendix = partData.kind === 'appendix';
    const declaredNumber = Number(partData.part ?? partNumber);

    for (const file of fs.readdirSync(partDirPath)) {
      if (!file.endsWith('.md') || file === 'index.md' || file === 'README.md') continue;

      const filePath = path.join(partDirPath, file);
      const { data, body } = parseFrontMatter(readFile(filePath));

      const slug = file.replace(/\.md$/, '');
      const relPath = `${entry.name}/${slug}`;
      if (HIDDEN_PAGES.includes(relPath)) continue;

      const chapterNumber = Number(data.chapter);

      chapters.push({
        slug,
        title: data.title ?? titleFromHeading(body) ?? titleFromSlug(slug),
        order: orderOf(data, chapters.length + 1),
        number: Number.isFinite(chapterNumber) ? chapterNumber : Number.NaN,
        kind: data.kind ?? 'chapter',
        href: `/course/${entry.name}/${slug}`,
        relPath,
        filePath,
        partDir: entry.name,
        partTitle,
        partNumber,
        courseDir,
      });
    }

    if (chapters.length === 0) continue;

    chapters.sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      if (Number.isFinite(a.number) && Number.isFinite(b.number) && a.number !== b.number) {
        return a.number - b.number;
      }
      return a.title.localeCompare(b.title, 'ru', { numeric: true });
    });
    parts.push({
      dir: entry.name,
      title: partTitle,
      order: Number.isFinite(declaredNumber) ? declaredNumber : parts.length + 1,
      number: partNumber,
      isAppendix,
      chapters,
    });
  }

  parts.sort((a, b) => {
    if (a.isAppendix !== b.isAppendix) return a.isAppendix ? 1 : -1;
    return a.order - b.order || a.dir.localeCompare(b.dir);
  });

  return {
    dir: courseDir,
    title: courseIndex.data.title ?? courseDir,
    status: courseIndex.data.status ?? 'draft',
    parts,
  };
}

let coursesCache: CourseNode[] | null = null;

export function getCourses(): CourseNode[] {
  if (coursesCache) return coursesCache;

  const dirNames = fs
    .readdirSync(contentRoot(), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  coursesCache = dirNames
    .filter((dir) => VISIBLE_COURSES.includes(dir))
    .map(readCourse)
    .filter((course): course is CourseNode => course !== null);

  return coursesCache;
}

export function getCourse(dir: string): CourseNode | undefined {
  return getCourses().find((course) => course.dir === dir);
}

export function getFirstCourse(): CourseNode | undefined {
  return getCourses()[0];
}

export function getChapter(partDir: string, slug: string) {
  for (const course of getCourses()) {
    const flat = course.parts.flatMap((part) => part.chapters);
    const index = flat.findIndex((item) => item.partDir === partDir && item.slug === slug);
    if (index === -1) continue;

    const chapter = flat[index];
    return {
      course,
      chapter,
      prev: index > 0 ? flat[index - 1] : null,
      next: index < flat.length - 1 ? flat[index + 1] : null,
      body: parseFrontMatter(readFile(chapter.filePath)).body,
    };
  }

  return null;
}

export function getAllChapters(): ChapterNode[] {
  return getCourses().flatMap((course) => course.parts.flatMap((part) => part.chapters));
}

export function getChapterBody(chapter: ChapterNode): string {
  return parseFrontMatter(readFile(chapter.filePath)).body;
}

export function getCourseIndexBody(course: CourseNode): string {
  const filePath = path.join(contentRoot(), course.dir, 'index.md');
  return parseFrontMatter(readFile(filePath)).body;
}

export function getPartIndexBody(course: CourseNode, part: PartNode): string {
  for (const name of ['index.md', 'README.md']) {
    const filePath = path.join(contentRoot(), course.dir, part.dir, name);
    if (fs.existsSync(filePath)) return parseFrontMatter(readFile(filePath)).body;
  }

  return '';
}

/**
 * Превращает относительную ссылку на файл контента в адрес страницы.
 * `keep` — оставить как есть (внешние ссылки, якоря), `text-only` — ссылка
 * ведёт на материал, которого нет в читалке: оставляем только текст.
 */
export function resolveContentHref(fromPartDir: string, href: string): LinkResolution {
  if (/^(https?:|mailto:|tel:|#)/i.test(href)) return { kind: 'keep' };

  const pathPart = href.split('#')[0].split('?')[0];
  if (!pathPart.endsWith('.md')) return { kind: 'keep' };

  const targetRel = path.posix
    .normalize(path.posix.join(fromPartDir, pathPart))
    .replace(/\.md$/, '');

  const target = getAllChapters().find((chapter) => chapter.relPath === targetRel);
  return target ? { kind: 'href', href: target.href } : { kind: 'text-only' };
}
