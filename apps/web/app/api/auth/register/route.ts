import { NextResponse } from 'next/server';
import { checkPassword, hashPassword, isValidLogin, normalizeLogin } from '@ai-course/core/auth';
import { getPrisma } from '@/lib/db';
import { bumpThrottle, createSession, requestIp, SESSION_COOKIE, sessionCookieOptions, writeAudit } from '@/lib/auth';

const REGISTER_RULE = { limit: 5, windowMs: 60 * 60 * 1000, blockMs: 60 * 60 * 1000 };

function back(request: Request, query: string) {
  return NextResponse.redirect(new URL(`/register?${query}`, request.url), 303);
}

export async function POST(request: Request) {
  const form = await request.formData();
  const rawLogin = String(form.get('login') ?? '');
  const password = String(form.get('password') ?? '');
  const contact = String(form.get('contact') ?? '').trim();
  const login = normalizeLogin(rawLogin);

  if (!isValidLogin(login)) return back(request, `error=login-invalid&login=${encodeURIComponent(rawLogin)}`);

  const problem = checkPassword(password, login);
  if (problem === 'too-common') {
    return back(request, `error=password-common&login=${encodeURIComponent(rawLogin)}`);
  }
  if (problem) return back(request, `error=password-weak&login=${encodeURIComponent(rawLogin)}`);

  const ip = requestIp(request);
  const throttle = await bumpThrottle('register', `ip:${ip}`, REGISTER_RULE);
  if (throttle.blocked) {
    return back(request, `error=throttled&login=${encodeURIComponent(rawLogin)}`);
  }

  const prisma = getPrisma();
  const existing = await prisma.user.findUnique({ where: { login } });

  if (existing?.passwordHash) {
    return back(request, `error=login-taken&login=${encodeURIComponent(rawLogin)}`);
  }

  const passwordHash = await hashPassword(password);

  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: { passwordHash, mustChangePassword: false, contact: contact || existing.contact },
      })
    : await prisma.user.create({ data: { login, passwordHash, contact: contact || null } });

  await writeAudit({
    actorId: user.id,
    subjectId: user.id,
    action: existing ? 'user.claimed' : 'user.registered',
  });

  const token = await createSession(user.id, { ip, userAgent: request.headers.get('user-agent') ?? undefined });
  const response = NextResponse.redirect(new URL('/', request.url), 303);
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(30 * 24 * 60 * 60));
  return response;
}
