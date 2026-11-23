import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { checkPassword, hashPassword, verifyPassword } from '@ai-course/core/auth';import { getPrisma } from '@/lib/db';
import {
  getCurrentUser,
  SESSION_COOKIE,
  sessionCookieOptions,
  writeAudit,
} from '@/lib/auth';

export async function POST(request: Request) {
  const user = await getCurrentUser();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  if (!user || !token) {
    return NextResponse.redirect(new URL('/login?error=no-session', request.url), 303);
  }

  const form = await request.formData();
  const currentPassword = String(form.get('currentPassword') ?? '');
  const password = String(form.get('password') ?? '');
  const repeat = String(form.get('repeat') ?? '');

  const back = (error: string) =>
    NextResponse.redirect(new URL(`/change-password?error=${error}`, request.url), 303);

  const prisma = getPrisma();
  const record = await prisma.user.findUnique({ where: { id: user.id } });
  if (!record) return NextResponse.redirect(new URL('/login', request.url), 303);

  if (!record.mustChangePassword) {
    const ok = await verifyPassword(currentPassword, record.passwordHash);
    if (!ok) return back('wrong-password');
  }

  if (password !== repeat) return back('password-mismatch');

  const problem = checkPassword(password, record.login);
  if (problem === 'too-common') return back('password-common');
  if (problem) return back('password-weak');

  const passwordHash = await hashPassword(password);
  await prisma.user.update({
    where: { id: record.id },
    data: { passwordHash, mustChangePassword: false },
  });
  await writeAudit({ actorId: record.id, subjectId: record.id, action: 'user.password_changed' });

  const response = NextResponse.redirect(new URL('/', request.url), 303);
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(30 * 24 * 60 * 60));
  return response;
}
