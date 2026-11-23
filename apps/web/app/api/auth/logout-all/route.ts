import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { hashToken } from '@ai-course/core/auth';
import {
  revokeAllSessions,
  revokeCurrentSession,
  SESSION_COOKIE,
  sessionCookieOptions,
} from '@/lib/auth';
import { getPrisma } from '@/lib/db';

export async function POST(request: Request) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  if (token) {
    const session = await getPrisma().session.findUnique({
      where: { tokenHash: hashToken(token) },
      select: { userId: true },
    });

    if (session) await revokeAllSessions(session.userId);
    else await revokeCurrentSession(token);
  }

  const response = NextResponse.redirect(new URL('/login', request.url), 303);
  response.cookies.set(SESSION_COOKIE, '', sessionCookieOptions(0));
  return response;
}
