import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { revokeCurrentSession, SESSION_COOKIE, sessionCookieOptions } from '@/lib/auth';

export async function POST(request: Request) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) await revokeCurrentSession(token);

  const response = NextResponse.redirect(new URL('/login', request.url), 303);
  response.cookies.set(SESSION_COOKIE, '', sessionCookieOptions(0));
  return response;
}
