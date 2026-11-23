import { NextResponse } from 'next/server';
import { normalizeLogin, verifyPassword } from '@ai-course/core/auth';
import { getPrisma } from '@/lib/db';
import {
  bumpThrottle,
  createSession,
  requestIp,
  resetThrottle,
  SESSION_COOKIE,
  sessionCookieOptions,
  safeNext,
} from '@/lib/auth';

const IP_RULE = { limit: 20, windowMs: 10 * 60 * 1000, blockMs: 10 * 60 * 1000 };
const LOGIN_RULE = { limit: 10, windowMs: 10 * 60 * 1000, blockMs: 15 * 60 * 1000 };

export async function POST(request: Request) {
  const form = await request.formData();
  const rawLogin = String(form.get('login') ?? '');
  const password = String(form.get('password') ?? '');
  const next = safeNext(String(form.get('next') ?? ''));
  const login = normalizeLogin(rawLogin);

  const back = (error: string) =>
    NextResponse.redirect(
      new URL(`/login?error=${error}&next=${encodeURIComponent(next)}`, request.url),
      303,
    );

  const ip = requestIp(request);
  const ipThrottle = await bumpThrottle('login-ip', `ip:${ip}`, IP_RULE);
  const loginThrottle = await bumpThrottle('login', `login:${login}`, LOGIN_RULE);
  if (ipThrottle.blocked || loginThrottle.blocked) return back('throttled');

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({ where: { login } });
  const valid = await verifyPassword(password, user?.passwordHash ?? null);

  if (!user || !valid) return back('invalid-credentials');

  await resetThrottle('login', `login:${login}`);
  await resetThrottle('login-ip', `ip:${ip}`);

  const token = await createSession(user.id, {
    ip,
    userAgent: request.headers.get('user-agent') ?? undefined,
  });
  await prisma.user.update({ where: { id: user.id }, data: { updatedAt: new Date() } });

  const target = user.mustChangePassword ? '/change-password' : next;
  const response = NextResponse.redirect(new URL(target, request.url), 303);
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(30 * 24 * 60 * 60));
  return response;
}
