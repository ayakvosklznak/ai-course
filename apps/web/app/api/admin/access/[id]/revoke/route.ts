import { NextResponse } from 'next/server';
import { getCurrentUser, isStaff } from '@/lib/auth';
import { revokeAccess } from '@/lib/entitlements';
import { getPrisma } from '@/lib/db';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.redirect(new URL('/login?next=/admin/access', request.url), 303);
  if (!isStaff(actor)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const { id } = await context.params;
  const form = await request.formData();
  const reason = String(form.get('reason') ?? '').trim();

  const entitlement = await getPrisma().entitlement.findUnique({
    where: { id },
    select: { userId: true, user: { select: { login: true } } },
  });
  const login = entitlement?.user.login ?? '';
  const back = (query: string) =>
    NextResponse.redirect(new URL(`/admin/access?${query}`, request.url), 303);

  if (!reason) return back(`login=${encodeURIComponent(login)}&error=reason-required`);

  const result = await revokeAccess(id, reason, actor.id);

  if (result === 'not-found') return back('error=not-found');
  if (result === 'already-revoked') return back(`login=${encodeURIComponent(login)}&error=already-revoked`);

  return back(`login=${encodeURIComponent(login)}&ok=revoked`);
}
