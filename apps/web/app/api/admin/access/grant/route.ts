import { NextResponse } from 'next/server';
import { getCurrentUser, isStaff } from '@/lib/auth';
import { grantAccess } from '@/lib/entitlements';

export async function POST(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.redirect(new URL('/login?next=/admin/access', request.url), 303);
  if (!isStaff(actor)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const form = await request.formData();
  const login = String(form.get('login') ?? '').trim();
  const productSlug = String(form.get('product') ?? '').trim();
  const untilRaw = String(form.get('until') ?? '').trim();
  const note = String(form.get('note') ?? '').trim() || undefined;

  const back = (query: string) =>
    NextResponse.redirect(new URL(`/admin/access?${query}`, request.url), 303);

  if (!login) return back('error=login-required');

  let validUntil: Date | null = null;
  if (untilRaw) {
    const parsed = new Date(`${untilRaw}T23:59:59`);
    if (Number.isNaN(parsed.getTime())) return back(`error=bad-date&login=${encodeURIComponent(login)}`);
    validUntil = parsed;
  }

  const result = await grantAccess({
    login,
    productSlug,
    validUntil,
    actorId: actor.id,
    note,
  });

  if (result.action === 'unknown-product') {
    return back(`error=unknown-product&login=${encodeURIComponent(login)}`);
  }
  if (result.action === 'invalid-login') {
    return back('error=login-required');
  }

  return back(`login=${encodeURIComponent(login)}&ok=${result.action}`);
}
