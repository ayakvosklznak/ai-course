import { writeAudit } from './auth';
import { getPrisma } from './db';
import {
  getQuiz,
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
  pendingCount: number;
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
  pendingCount: number;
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
    pendingCount: row.pendingCount,
    hasErrors,
    revealed: isReviewRevealed({
      score: row.score,
      checkedMax: row.checkedMax,
      maxScore: row.maxScore,
      pendingCount: row.pendingCount,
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
 * Записывает попытку. Идентификатор приходит с формы: повторная отправка
 * возвращает уже сохранённый результат вместо второй записи.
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
        pendingCount: graded.pendingCount,
        status: graded.pendingCount > 0 ? 'pending_review' : 'graded',
        answers: {
          create: graded.answers.map((answer) => ({
            questionNumber: answer.number,
            selected: answer.selected.join(','),
            textAnswer: answer.text || null,
            isCorrect: answer.correct,
            reviewStatus:
              answer.status === 'pending' ? 'pending' : answer.status === 'skipped' ? 'skipped' : null,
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
    // Параллельная отправка того же идентификатора: возвращаем сохранённое.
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

export type ReviewOutcome = 'accepted' | 'rejected' | 'not-found' | 'already-reviewed';

/** Решение человека по открытому ответу: только оно меняет итоговый балл. */
export async function reviewOpenAnswer(
  answerId: string,
  decision: 'accepted' | 'rejected',
  actorId: string,
): Promise<ReviewOutcome> {
  const prisma = getPrisma();
  const answer = await prisma.quizAnswer.findUnique({ where: { id: answerId } });
  if (!answer) return 'not-found';
  if (answer.reviewStatus !== 'pending') return 'already-reviewed';

  await prisma.$transaction(async (tx) => {
    await tx.quizAnswer.update({
      where: { id: answerId },
      data: {
        isCorrect: decision === 'accepted',
        reviewStatus: decision,
        reviewedBy: actorId,
        reviewedAt: new Date(),
      },
    });

    const answers = await tx.quizAnswer.findMany({ where: { attemptId: answer.attemptId } });
    const score = answers.filter((item) => item.isCorrect === true).length;
    const checkedMax = answers.filter((item) => item.isCorrect !== null).length;
    const pendingCount = answers.filter((item) => item.isCorrect === null).length;

    await tx.quizAttempt.update({
      where: { id: answer.attemptId },
      data: {
        score,
        checkedMax,
        maxScore: answers.length,
        pendingCount,
        status: pendingCount > 0 ? 'pending_review' : 'graded',
      },
    });
  });

  await writeAudit({
    actorId,
    action: decision === 'accepted' ? 'quiz.answer.accepted' : 'quiz.answer.rejected',
    details: { answerId, attemptId: answer.attemptId, question: answer.questionNumber },
  });

  return decision;
}

export interface PendingReviewView {
  answerId: string;
  quizSlug: string;
  quizTitle: string;
  questionNumber: number;
  prompt: string;
  login: string;
  attemptNumber: number;
  submittedAt: Date;
  text: string;
}

export async function pendingOpenAnswers(): Promise<PendingReviewView[]> {
  const rows = await getPrisma().quizAnswer.findMany({
    where: { reviewStatus: 'pending' },
    orderBy: { attempt: { submittedAt: 'asc' } },
    include: { attempt: { include: { user: true } } },
  });

  return rows.map((row) => {
    const quiz = getQuiz(row.attempt.quizSlug);
    const question = quiz?.questions.find((item) => item.number === row.questionNumber);

    return {
      answerId: row.id,
      quizSlug: row.attempt.quizSlug,
      quizTitle: quiz?.title ?? row.attempt.quizSlug,
      questionNumber: row.questionNumber,
      prompt: question?.prompt ?? '',
      login: row.attempt.user.login,
      attemptNumber: row.attempt.attemptNumber,
      submittedAt: row.attempt.submittedAt,
      text: row.textAnswer ?? '',
    };
  });
}

export interface StudentQuizStat {
  login: string;
  quizSlug: string;
  attempts: number;
  bestScore: number;
  maxScore: number;
  pending: number;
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
        pending: row.pendingCount,
        lastSubmittedAt: row.submittedAt,
      });
      continue;
    }

    current.attempts += 1;
    current.bestScore = Math.max(current.bestScore, row.score);
    current.maxScore = Math.max(current.maxScore, row.maxScore);
    current.pending += row.pendingCount;
  }

  return [...map.values()].sort(
    (a, b) => a.login.localeCompare(b.login) || a.quizSlug.localeCompare(b.quizSlug),
  );
}
