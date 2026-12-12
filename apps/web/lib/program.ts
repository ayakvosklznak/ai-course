import {
  getCourseIndexBody,
  getPartIndexBody,
  type ChapterNode,
  type CourseNode,
} from './content.ts';

/** Факты о курсе, которые автор указывает в начале `index.md` курса. */
export interface CourseFacts {
  promise: string | null;
  audience: string | null;
  format: string | null;
  tool: string | null;
  systems: string | null;
  version: string | null;
}

export interface ProgramPart {
  dir: string;
  title: string;
  isAppendix: boolean;
  goal: string | null;
  duration: string | null;
  chapters: ChapterNode[];
}

export interface ProgramOverview {
  facts: CourseFacts;
  outcomes: string | null;
  parts: ProgramPart[];
  chapterCount: number;
}

const FACT_LABELS: Record<keyof CourseFacts, string> = {
  promise: 'Обещание',
  audience: 'Аудитория',
  format: 'Формат',
  tool: 'Основной инструмент',
  systems: 'Операционные системы',
  version: 'Версия продукта',
};

function introBlock(body: string): string {
  const nextSection = body.search(/^##\s/m);
  return nextSection === -1 ? body : body.slice(0, nextSection);
}

function parseFacts(intro: string): CourseFacts {
  const values = new Map<string, string>();

  for (const line of intro.split(/\r?\n/)) {
    const match = line.match(/^\*\*(.+?):\*\*\s*(.+?)\s*$/);
    if (match) values.set(match[1].trim(), match[2].trim());
  }

  const facts = {} as CourseFacts;
  for (const key of Object.keys(FACT_LABELS) as (keyof CourseFacts)[]) {
    facts[key] = values.get(FACT_LABELS[key]) ?? null;
  }

  return facts;
}

function section(body: string, title: string): string | null {
  const lines = body.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `## ${title}`);
  if (start === -1) return null;

  const rest = lines.slice(start + 1);
  const nextSection = rest.findIndex((line) => /^##\s/.test(line));
  const content = (nextSection === -1 ? rest : rest.slice(0, nextSection)).join('\n').trim();

  return content.length > 0 ? content : null;
}

/** Первая строка части вида «*Задача части: …*» — краткое назначение модуля. */
function partGoal(body: string): string | null {
  const match = body.match(/^\*([^*\n]+)\*\s*$/m);
  if (!match) return null;

  const goal = match[1].replace(/^Задача части:\s*/i, '').trim();
  return goal.length > 0 ? goal : null;
}

function partDuration(body: string): string | null {
  const match = body.match(/^\*\*Ориентировочное время:\*\*\s*(.+?)\s*$/m);
  return match ? match[1] : null;
}

export function getProgramOverview(course: CourseNode): ProgramOverview {
  const courseBody = getCourseIndexBody(course);

  const parts = course.parts.map((part) => {
    const partBody = getPartIndexBody(course, part);

    return {
      dir: part.dir,
      title: part.title,
      isAppendix: part.isAppendix,
      goal: partGoal(partBody),
      duration: partDuration(partBody),
      chapters: part.chapters,
    };
  });

  return {
    facts: parseFacts(introBlock(courseBody)),
    outcomes: section(courseBody, 'Чему учит курс'),
    parts,
    chapterCount: parts.reduce((total, part) => total + part.chapters.length, 0),
  };
}
