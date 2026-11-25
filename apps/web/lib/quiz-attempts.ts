import { getPrisma } from './db';
import {
  gradeQuiz,
  isReviewRevealed,
  MAX_ATTEMPTS,
  type Quiz,
  type QuizAnswerInput,
} from './quiz';

const ATTEMPT_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

export interface AttemptAnswerView {
  number: number;
  selected: string[];
  text: string;
  correct: boolean | null;
}

export interface AttemptView {
  id: string;
  attemptNumber: number;
  submittedAt: Date;
  score: number;
  checkedMax: number;
  maxScore: number;
  hasErrors: boolean;
  revealed: boolean;
  answers: AttemptAnswerView[];
}

interface AttemptRow {
  id: string;
  attemptNumber: number;
  submittedAt: Date;
  score: number;
  checkedMax: number;
  maxScore: number;
  answers: {
    questionNumber: number;
    selected: string;
    textAnswer: string | null;
    isCorrect: boolean | null;
  }[];
}

function splitSelected(value: string): string[] {
  return value ? value.split(',').filter(Boolean) : [];
}

function toView(row: AttemptRow, attemptsUsed: number): AttemptView {
  const answers = [...row.answers]
    .sort((a, b) => a.questionNumber - b.questionNumber)
    .map((answer) => ({
      number: answer.questionNumber,
      selected: splitSelected(answer.selected),
      text: answer.textAnswer ?? '',
      correct: answer.isCorrect,
    }));

  const hasErrors = answers.some((answer) => answer.correct === false);

  return {
    id: row.id,
    attemptNumber: row.attemptNumber,
    submittedAt: row.submittedAt,
    score: row.score,
    checkedMax: row.checkedMax,
    maxScore: row.maxScore,
    hasErrors,
    revealed: isReviewRevealed({
      score: row.score,
      checkedMax: row.checkedMax,
      maxScore: row.maxScore,
      hasErrors,
      attemptsUsed,
    }),
    answers,
  };
}

const attemptInclude = {
  answers: {
    select: {
      questionNumber: true,
      selected: true,
      textAnswer: true,
      isCorrect: true,
    },
  },
};

export async function listAttempts(userId: string, quizSlug: string): Promise<AttemptView[]> {
  const rows = await getPrisma().quizAttempt.findMany({
    where: { userId, quizSlug },
    orderBy: { attemptNumber: 'asc' },
    include: attemptInclude,
  });

  return rows.map((row) => toView(row, rows.length));
}

export type SubmitOutcome =
  | { kind: 'ok'; attempt: AttemptView; attemptsUsed: number }
  | { kind: 'limit' }
  | { kind: 'invalid' };

/**
 * Р—Р°РїРёСЃС‹РІР°РµС‚ РїРѕРїС‹С‚РєСѓ. РРґРµРЅС‚РёС„РёРєР°С‚РѕСЂ РїСЂРёС…РѕРґРёС‚ СЃ С„РѕСЂРјС‹: РїРѕРІС‚РѕСЂРЅР°СЏ РѕС‚РїСЂР°РІРєР°
 * РІРѕР·РІСЂР°С‰Р°РµС‚ СѓР¶Рµ СЃРѕС…СЂР°РЅС‘РЅРЅС‹Р№ СЂРµР·СѓР»СЊС‚Р°С‚ РІРјРµСЃС‚Рѕ РІС‚РѕСЂРѕР№ Р·Р°РїРёСЃРё.
 */
export async function submitAttempt(input: {
  userId: string;
  quiz: Quiz;
  attemptId: string;
  answers: QuizAnswerInput[];
}): Promise<SubmitOutcome> {
  if (!ATTEMPT_ID_PATTERN.test(input.attemptId)) return { kind: 'invalid' };

  const prisma = getPrisma();
  const existing = await prisma.quizAttempt.findUnique({
    where: { id: input.attemptId },
    include: attemptInclude,
  });

  if (existing) {
    if (existing.userId !== input.userId || existing.quizSlug !== input.quiz.slug) {
      return { kind: 'invalid' };
    }
    const attemptsUsed = await prisma.quizAttempt.count({
      where: { userId: input.userId, quizSlug: input.quiz.slug },
    });
    return { kind: 'ok', attempt: toView(existing, attemptsUsed), attemptsUsed };
  }

  const alreadyUsed = await prisma.quizAttempt.count({
    where: { userId: input.userId, quizSlug: input.quiz.slug },
  });
  if (alreadyUsed >= MAX_ATTEMPTS) return { kind: 'limit' };

  const graded = gradeQuiz(input.quiz, input.answers);

  try {
    const created = await prisma.quizAttempt.create({
      data: {
        id: input.attemptId,
        userId: input.userId,
        quizSlug: input.quiz.slug,
        attemptNumber: alreadyUsed + 1,
        keyHash: input.quiz.keyHash,
        score: graded.score,
        checkedMax: graded.checkedMax,
        maxScore: graded.maxScore,
        pendingCount: 0,
        status: 'graded',
        answers: {
          create: graded.answers.map((answer) => ({
            questionNumber: answer.number,
            selected: answer.selected.join(','),
            textAnswer: answer.text || null,
            isCorrect: answer.correct,
            reviewStatus: answer.status === 'skipped' ? 'skipped' : null,
          })),
        },
      },
      include: attemptInclude,
    });

    return {
      kind: 'ok',
      attempt: toView(created, alreadyUsed + 1),
      attemptsUsed: alreadyUsed + 1,
    };
  } catch {
    // РџР°СЂР°Р»Р»РµР»СЊРЅР°СЏ РѕС‚РїСЂР°РІРєР° С‚РѕРіРѕ Р¶Рµ РёРґРµРЅС‚РёС„РёРєР°С‚РѕСЂР°: РІРѕР·РІСЂР°С‰Р°РµРј СЃРѕС…СЂР°РЅС‘РЅРЅРѕРµ.
    const raced = await prisma.quizAttempt.findUnique({
      where: { id: input.attemptId },
      include: attemptInclude,
    });
    if (!raced || raced.userId !== input.userId) return { kind: 'invalid' };

    const attemptsUsed = await prisma.quizAttempt.count({
      where: { userId: input.userId, quizSlug: input.quiz.slug },
    });
    return { kind: 'ok', attempt: toView(raced, attemptsUsed), attemptsUsed };
  }
}

export interface StudentQuizStat {
  login: string;
  quizSlug: string;
  attempts: number;
  bestScore: number;
  maxScore: number;
  lastSubmittedAt: Date;
}

export async function quizStats(): Promise<StudentQuizStat[]> {
  const rows = await getPrisma().quizAttempt.findMany({
    orderBy: { submittedAt: 'desc' },
    include: { user: { select: { login: true } } },
  });

  const map = new Map<string, StudentQuizStat>();
  for (const row of rows) {
    const key = `${row.user.login}|${row.quizSlug}`;
    const current = map.get(key);
    if (!current) {
      map.set(key, {
        login: row.user.login,
        quizSlug: row.quizSlug,
        attempts: 1,
        bestScore: row.score,
        maxScore: row.maxScore,
        lastSubmittedAt: row.submittedAt,
      });
      continue;
    }

    current.attempts += 1;
    current.bestScore = Math.max(current.bestScore, row.score);
    current.maxScore = Math.max(current.maxScore, row.maxScore);
  }

  return [...map.values()].sort(
    (a, b) => a.login.localeCompare(b.login) || a.quizSlug.localeCompare(b.quizSlug),
  );
}

/** Сводка одного ученика по всем квизам: для трекера прохождения. */
export interface StudentQuizProgress {
  quizSlug: string;
  attempts: number;
  bestScore: number;
  maxScore: number;
  lastSubmittedAt: Date;
  passed: boolean;
}

export async function studentProgress(
  userId: string,
  passMark = 0.7,
): Promise<Map<string, StudentQuizProgress>> {
  const rows = await getPrisma().quizAttempt.findMany({
    where: { userId },
    orderBy: { attemptNumber: 'asc' },
  });

  const map = new Map<string, StudentQuizProgress>();
  for (const row of rows) {
    const current = map.get(row.quizSlug);
    const passed = row.maxScore > 0 && row.score / row.maxScore >= passMark;

    if (!current) {
      map.set(row.quizSlug, {
        quizSlug: row.quizSlug,
        attempts: 1,
        bestScore: row.score,
        maxScore: row.maxScore,
        lastSubmittedAt: row.submittedAt,
        passed,
      });
      continue;
    }

    current.attempts += 1;
    current.bestScore = Math.max(current.bestScore, row.score);
    current.maxScore = Math.max(current.maxScore, row.maxScore);
    current.lastSubmittedAt = row.submittedAt;
    current.passed = current.passed || passed;
  }

  return map;
}




