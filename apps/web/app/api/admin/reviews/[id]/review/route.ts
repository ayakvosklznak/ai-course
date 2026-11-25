import { NextResponse } from 'next/server';
import { getCurrentUser, isStaff } from '@/lib/auth';
import { reviewOpenAnswer } from '@/lib/quiz-attempts';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.redirect(new URL('/login?next=/admin/reviews', request.url), 303);
  if (!isStaff(actor)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const { id } = await params;
  const form = await request.formData();
  const decision = String(form.get('decision') ?? '');

  const back = (query: string) => NextResponse.redirect(new URL(`/admin/reviews?${query}`, request.url), 303);

  if (decision !== 'accepted' && decision !== 'rejected') return back('error=bad-decision');

  const outcome = await reviewOpenAnswer(id, decision, actor.id);

  if (outcome === 'not-found') return back('error=not-found');
  if (outcome === 'already-reviewed') return back('error=already-reviewed');

  return back(`ok=${outcome}`);
}
