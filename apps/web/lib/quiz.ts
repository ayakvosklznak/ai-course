import { createHash } from 'node:crypto';
import { getAllChapters, getChapterBody, type ChapterNode } from './content.ts';

export const QUIZ_SLUG_PATTERN = /^chapter-\d+-quiz$/;
export const MAX_ATTEMPTS = 3;
export const OPEN_ANSWER_LIMIT = 4000;
const MULTIPLE_MARK = /\(несколько ответов\)/i;

export interface QuizOption {
  letter: string;
  text: string;
}

export interface QuizQuestion {
  number: number;
  /** Заголовок после номера: сам вопрос или короткое название ситуации. */
  title: string;
  /** Текст между заголовком и вариантами: ситуация, вводные данные, уточнение. */
  body: string;
  /** Заголовок и текст вместе: для текстовых мест вроде очереди проверки. */
  prompt: string;
  type: 'single' | 'multiple' | 'open';
  options: QuizOption[];
}

export interface QuizKeyEntry {
  number: number;
  open: boolean;
  correct: string[];
  /** Ключевые слова открытого ответа: по ним ответ проверяется автоматически. */
  keywords: string[];
}

export interface QuizExplanation {
  number: number;
  correct: string[];
  text: string;
}

export interface Quiz {
  slug: string;
  courseDir: string;
  title: string;
  chapterNumber: number | null;
  href: string;
  relPath: string;
  intro: string;
  questions: QuizQuestion[];
  key: QuizKeyEntry[];
  explanations: QuizExplanation[];
  scale: string;
  keyHash: string;
}

export interface QuizAnswerInput {
  number: number;
  selected: string[];
  text: string;
}

export interface GradedAnswer {
  number: number;
  selected: string[];
  text: string;
  correct: boolean;
  status: 'graded' | 'skipped';
}

export interface GradedQuiz {
  answers: GradedAnswer[];
  score: number;
  checkedMax: number;
  maxScore: number;
  hasErrors: boolean;
}

function sectionBetween(body: string, from: string, to: string | null): string {
  const start = body.indexOf(from);
  if (start === -1) return '';
  const rest = body.slice(start + from.length);
  if (!to) return rest;
  const end = rest.indexOf(to);
  return end === -1 ? rest : rest.slice(0, end);
}

function parseQuestions(section: string): QuizQuestion[] {
  const questions: QuizQuestion[] = [];

  for (const block of section.split(/^### /m).slice(1)) {
    const lines = block.split('\n');
    const heading = lines[0]?.trim() ?? '';
    const match = heading.match(/^(\d+)\.\s*(.+)$/);
    if (!match) continue;

    const options: QuizOption[] = [];
    const bodyLines: string[] = [];
    for (const line of lines.slice(1)) {
      const option = line.match(/^- ([A-Z])\.\s+(.+)$/);
      if (option) {
        options.push({ letter: option[1], text: option[2].trim() });
        continue;
      }
      // Текст до первого варианта — часть вопроса: ситуация и формулировка задачи.
      if (options.length === 0) bodyLines.push(line);
    }

    const title = match[2].trim();
    const body = bodyLines.join('\n').trim();
    const prompt = body ? `${title}\n\n${body}` : title;
    const type = options.length === 0 ? 'open' : MULTIPLE_MARK.test(title) ? 'multiple' : 'single';

    questions.push({ number: Number(match[1]), title, body, prompt, type, options });
  }

  return questions;
}

function parseExplanations(section: string): QuizExplanation[] {
  const explanations: QuizExplanation[] = [];

  for (const line of section.split('\n')) {
    const match = line.match(/^(\d+)\.\s+(.+)$/);
    if (!match) continue;

    const number = Number(match[1]);
    const body = match[2].trim();
    const letters = body.match(/^\*\*([A-Z][A-Z,\s]*)\*\*\s*—?\s*(.*)$/);

    if (letters) {
      explanations.push({
        number,
        correct: letters[1].split(',').map((letter) => letter.trim()).filter(Boolean),
        text: letters[2].trim(),
      });
    } else {
      explanations.push({ number, correct: [], text: body });
    }
  }

  return explanations;
}

function parseKey(section: string): QuizKeyEntry[] {
  const fenced = section.match(/```quiz-key\r?\n([\s\S]*?)```/);
  if (!fenced) return [];

  const entries: QuizKeyEntry[] = [];
  for (const line of fenced[1].split('\n')) {
    const match = line.trim().match(/^(\d+):\s*(?:\[([A-Z,\s]+)\]|(open)(?:\s*\[([^\]]*)\])?)$/);
    if (!match) continue;

    entries.push({
      number: Number(match[1]),
      open: match[3] === 'open',
      correct: match[2] ? match[2].split(',').map((letter) => letter.trim()).filter(Boolean) : [],
      keywords: match[4]
        ? match[4].split(',').map((keyword) => keyword.trim()).filter(Boolean)
        : [],
    });
  }

  return entries;
}

export function isQuizChapter(chapter: ChapterNode): boolean {
  return QUIZ_SLUG_PATTERN.test(chapter.slug);
}

function buildQuiz(chapter: ChapterNode, body: string): Quiz {
  const questions = parseQuestions(sectionBetween(body, '## Вопросы', '## Ответы и разбор'));
  const explanations = parseExplanations(
    sectionBetween(body, '## Ответы и разбор', '## Ключ ответов'),
  );
  const key = parseKey(sectionBetween(body, '## Ключ ответов', '## Шкала'));
  const keyHash = createHash('sha256')
    .update(
      JSON.stringify({
        questions: questions.map((question) => [question.number, question.type, question.options.map((option) => option.letter)]),
        key: key.map((entry) => [entry.number, entry.open, entry.correct, entry.keywords]),
      }),
    )
    .digest('hex')
    .slice(0, 16);

  return {
    slug: chapter.slug,
    courseDir: chapter.courseDir,
    title: chapter.title,
    chapterNumber: Number.isFinite(chapter.number) ? chapter.number : null,
    href: chapter.href,
    relPath: chapter.relPath,
    intro: body.split('## Вопросы')[0].trim(),
    questions,
    key,
    explanations,
    scale: sectionBetween(body, '## Шкала', null),
    keyHash,
  };
}

export interface QuizProblem {
  quiz: string;
  question: number;
  problem: string;
}

/** Сверяет ключ, разбор и тип вопроса. Возвращает список расхождений. */
export function validateQuiz(quiz: Quiz): QuizProblem[] {
  const problems: QuizProblem[] = [];
  const add = (question: number, problem: string) =>
    problems.push({ quiz: quiz.slug, question, problem });

  if (quiz.key.length !== quiz.questions.length) {
    add(0, `в ключе ${quiz.key.length} вопросов, в квизе ${quiz.questions.length}`);
  }

  for (const question of quiz.questions) {
    const entry = quiz.key.find((item) => item.number === question.number);
    const explanation = quiz.explanations.find((item) => item.number === question.number);

    if (!entry) {
      add(question.number, 'вопроса нет в ключе ответов');
      continue;
    }

    if (!explanation) add(question.number, 'нет разбора ответа');

    if (question.type === 'open') {
      if (!entry.open) add(question.number, 'у вопроса нет вариантов, а в ключе он не открытый');
      if (entry.keywords.length < MIN_OPEN_KEYWORDS) {
        add(
          question.number,
          `у открытого вопроса ${entry.keywords.length} ключевых слов, нужно не меньше ${MIN_OPEN_KEYWORDS}`,
        );
      }
      for (const keyword of entry.keywords) {
        if (keyword.length < 4) add(question.number, `ключевое слово «${keyword}» короче 4 символов`);
      }
      continue;
    }

    if (entry.open) {
      add(question.number, 'у вопроса есть варианты, а в ключе он открытый');
      continue;
    }

    if (entry.keywords.length > 0) {
      add(question.number, 'у вопроса с вариантами указаны ключевые слова');
    }

    if (entry.correct.length === 0) add(question.number, 'в ключе нет верного варианта');

    const letters = question.options.map((option) => option.letter);
    for (const letter of entry.correct) {
      if (!letters.includes(letter)) add(question.number, `вопроса нет среди вариантов: ${letter}`);
    }

    if (question.type === 'multiple' && entry.correct.length < 2) {
      add(question.number, 'вопрос с несколькими ответами, а в ключе один вариант');
    }

    if (question.type === 'single' && entry.correct.length !== 1) {
      add(question.number, 'вопрос с одним ответом, а в ключе несколько вариантов');
    }

    if (question.type === 'multiple' && entry.correct.length === question.options.length) {
      add(question.number, 'все варианты верные: вопрос ничего не проверяет');
    }

    const words = question.title
      .replace(/\(.*?\)/g, '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (words.length < 2 && question.body.length === 0) {
      add(question.number, `нет формулировки вопроса, только заголовок «${question.title}»`);
    }

    if (explanation) {
      const sameLength = explanation.correct.length === entry.correct.length;
      const sameLetters =
        sameLength && entry.correct.every((letter) => explanation.correct.includes(letter));
      if (explanation.correct.length > 0 && !sameLetters) {
        add(
          question.number,
          `ключ (${entry.correct.join(', ') || 'нет'}) расходится с разбором (${explanation.correct.join(', ')})`,
        );
      }
    }
  }

  for (const entry of quiz.key) {
    if (!quiz.questions.some((question) => question.number === entry.number)) {
      add(entry.number, 'в ключе есть вопрос, которого нет в квизе');
    }
  }

  return problems;
}

function emptyKeyProblem(quiz: Quiz): QuizProblem[] {
  return [{ quiz: quiz.slug, question: 0, problem: 'нет блока ```quiz-key' }];
}

let quizCache: Map<string, Quiz> | null = null;

export function getQuizzes(courseDir?: string): Quiz[] {
  if (!quizCache) {
    const quizzes = getAllChapters()
      .filter(isQuizChapter)
      .map((chapter) => buildQuiz(chapter, getChapterBody(chapter)));

    quizCache = new Map(quizzes.map((quiz) => [`${quiz.courseDir}/${quiz.slug}`, quiz]));
  }

  const quizzes = [...quizCache.values()];
  return courseDir ? quizzes.filter((quiz) => quiz.courseDir === courseDir) : quizzes;
}

export function getQuiz(slug: string, courseDir?: string): Quiz | null {
  if (!QUIZ_SLUG_PATTERN.test(slug)) return null;
  return getQuizzes(courseDir).find((quiz) => quiz.slug === slug) ?? null;
}

/** Квиз, привязанный к номеру главы: нужен для призыва в конце главы. */
export function getQuizForChapter(courseDir: string, chapterNumber: number | null): Quiz | null {
  if (chapterNumber === null || !Number.isFinite(chapterNumber)) return null;
  return (
    getQuizzes(courseDir).find(
      (quiz) => quiz.courseDir === courseDir && quiz.chapterNumber === chapterNumber,
    ) ?? null
  );
}

/** Все расхождения контента: используется тестом и проверкой публикации. */
export function quizProblems(): QuizProblem[] {
  return getQuizzes().flatMap((quiz) =>
    quiz.key.length === 0 ? emptyKeyProblem(quiz) : validateQuiz(quiz),
  );
}

/** Минимум ключевых слов у открытого вопроса: иначе автоматическая проверка бессмысленна. */
const MIN_OPEN_KEYWORDS = 4;

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]+/g, ' ');
}

/**
 * Проверка открытого ответа по ключевым словам: слово считается найденным,
 * если начало слова совпадает с началом ключа — так учитываются падежи
 * («сценарий» и «сценария»).
 */
export function matchedKeywords(answer: string, keywords: string[]): string[] {
  const words = normalizeText(answer).split(' ').filter(Boolean);

  return keywords.filter((keyword) => {
    const stem = normalizeText(keyword).replace(/\s+/g, '');
    if (stem.length < 4) return false;
    return words.some((word) => word.startsWith(stem.slice(0, 5)));
  });
}

export function isOpenAnswerCorrect(answer: string, keywords: string[]): boolean {
  if (answer.trim().length === 0) return false;
  const needed = Math.ceil(keywords.length / 2);
  return matchedKeywords(answer, keywords).length >= needed;
}

export function normalizeAnswer(raw: unknown, question: QuizQuestion): QuizAnswerInput | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const value = raw as { selected?: unknown; text?: unknown };

  if (question.type === 'open') {
    const text = typeof value.text === 'string' ? value.text.trim().slice(0, OPEN_ANSWER_LIMIT) : '';
    return { number: question.number, selected: [], text };
  }

  const letters = question.options.map((option) => option.letter);
  const selected = Array.isArray(value.selected)
    ? [...new Set(value.selected.filter((item): item is string => typeof item === 'string'))]
    : [];

  if (selected.some((letter) => !letters.includes(letter))) return null;
  if (question.type === 'single' && selected.length > 1) return null;

  return { number: question.number, selected: selected.sort(), text: '' };
}

export function gradeQuiz(quiz: Quiz, answers: QuizAnswerInput[]): GradedQuiz {
  const graded: GradedAnswer[] = [];
  let score = 0;
  let checkedMax = 0;
  let hasErrors = false;

  for (const question of quiz.questions) {
    const entry = quiz.key.find((item) => item.number === question.number);
    const answer = answers.find((item) => item.number === question.number) ?? {
      number: question.number,
      selected: [],
      text: '',
    };

    if (question.type === 'open') {
      checkedMax += 1;

      if (answer.text.length === 0) {
        graded.push({ ...answer, correct: false, status: 'skipped' });
        hasErrors = true;
        continue;
      }

      // Открытый ответ проверяется автоматически по ключевым словам из ключа:
      // засчитываем, если найдена половина ключевых слов и больше.
      const correct = isOpenAnswerCorrect(answer.text, entry?.keywords ?? []);
      if (correct) score += 1;
      else hasErrors = true;
      graded.push({ ...answer, correct, status: 'graded' });
      continue;
    }

    const correct =
      Boolean(entry) &&
      entry!.correct.length === answer.selected.length &&
      entry!.correct.every((letter) => answer.selected.includes(letter));

    if (correct) score += 1;
    else hasErrors = true;
    checkedMax += 1;
    graded.push({ ...answer, correct, status: 'graded' });
  }

  return {
    answers: graded,
    score,
    checkedMax,
    maxScore: quiz.questions.length,
    hasErrors,
  };
}

/**
 * Разбор раскрывается, когда попытка решена без ошибок, или когда попытки
 * исчерпаны и ошибки остались.
 */
export function isReviewRevealed(input: {
  score: number;
  checkedMax: number;
  maxScore: number;
  hasErrors: boolean;
  attemptsUsed: number;
}): boolean {
  const solved = input.checkedMax > 0 && input.score === input.maxScore;
  if (solved) return true;
  return input.attemptsUsed >= MAX_ATTEMPTS && input.hasErrors;
}
