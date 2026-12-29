import { NextResponse } from 'next/server';
import { bumpThrottle, getCurrentUser, isStaff } from '@/lib/auth';
import { getChapter, getCourse } from '@/lib/content';
import { hasActiveEntitlement } from '@/lib/entitlements';
import { getQuiz, MAX_ATTEMPTS, normalizeAnswer } from '@/lib/quiz';
import { submitAttempt } from '@/lib/quiz-attempts';
import { resultView } from '@/lib/quiz-view';

interface RouteParams {
  params: Promise<{ slug: string }>;
}

export async function POST(request: Request, { params }: RouteParams) {
  const { slug } = await params;
  const quiz = getQuiz(slug);
  if (!quiz) return NextResponse.json({ error: 'not-found' }, { status: 404 });

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const partDir = quiz.relPath.split('/')[0];
  const chapter = getChapter(partDir, quiz.slug, quiz.courseDir);
  const course = chapter?.course ?? getCourse(quiz.courseDir);
  if (!course) return NextResponse.json({ error: 'not-found' }, { status: 404 });

  const allowed = isStaff(user) || (await hasActiveEntitlement(user.id, course.dir));
  if (!allowed) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const throttle = await bumpThrottle('quiz-submit', `${user.id}:${quiz.slug}`, {
    limit: 10,
    windowMs: 60_000,
    blockMs: 60_000,
  });
  if (throttle.blocked) {
    return NextResponse.json(
      { error: 'throttled' },
      { status: 429, headers: { 'retry-after': String(throttle.retryAfterSeconds) } },
    );
  }

  const body = (await request.json().catch(() => null)) as
    | { attemptId?: unknown; answers?: unknown }
    | null;

  if (!body || typeof body.attemptId !== 'string' || !Array.isArray(body.answers)) {
    return NextResponse.json({ error: 'bad-request' }, { status: 400 });
  }

  const given = body.answers as { number?: unknown }[];
  const known = new Set(quiz.questions.map((question) => question.number));
  if (given.some((item) => !known.has(Number(item?.number)))) {
    return NextResponse.json({ error: 'bad-answer' }, { status: 400 });
  }

  const answers = [];
  for (const question of quiz.questions) {
    const raw = given.find((item) => Number(item?.number) === question.number);
    const normalized = normalizeAnswer(raw, question);
    if (!normalized) return NextResponse.json({ error: 'bad-answer' }, { status: 400 });
    answers.push(normalized);
  }

  const outcome = await submitAttempt({
    userId: user.id,
    quiz,
    attemptId: body.attemptId,
    answers,
  });

  if (outcome.kind === 'invalid') {
    return NextResponse.json({ error: 'bad-request' }, { status: 400 });
  }
  if (outcome.kind === 'limit') {
    return NextResponse.json({ error: 'limit' }, { status: 409 });
  }

  return NextResponse.json({
    attempt: resultView(quiz, outcome.attempt),
    attemptsUsed: outcome.attemptsUsed,
    attemptsLeft: Math.max(0, MAX_ATTEMPTS - outcome.attemptsUsed),
  });
}
