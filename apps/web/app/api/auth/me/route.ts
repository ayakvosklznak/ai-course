import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { renewSession, SESSION_COOKIE, sessionCookieOptions } from '@/lib/auth';
import { getPrisma } from '@/lib/db';
import { hashToken } from '@ai-course/core/auth';

export const dynamic = 'force-dynamic';

/** Гость — это не ошибка: отвечаем 200 с пустым пользователем, чтобы не шуметь в консоли. */
export async function GET() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return NextResponse.json({ user: null });

  const renewed = await renewSession(token);
  if (!renewed) return NextResponse.json({ user: null });

  const session = await getPrisma().session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session) return NextResponse.json({ user: null });

  const response = NextResponse.json({
    user: {
      login: session.user.login,
      role: session.user.role,
      mustChangePassword: session.user.mustChangePassword,
    },
  });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(30 * 24 * 60 * 60));
  return response;
}
