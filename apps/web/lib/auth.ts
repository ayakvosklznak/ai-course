import { cookies } from 'next/headers';
import { createToken, hashToken } from '@ai-course/core/auth';
import { getPrisma } from './db';

export const SESSION_COOKIE = 'sid';
export const SESSION_TTL_DAYS = 30;
const RENEW_BEFORE_DAYS = 20;

export interface CurrentUser {
  id: string;
  login: string;
  role: 'STUDENT' | 'ADMIN' | 'OWNER';
  mustChangePassword: boolean;
}

function ttlMs(days: number) {
  return days * 24 * 60 * 60 * 1000;
}

export function sessionCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

export async function createSession(userId: string, meta: { ip?: string; userAgent?: string }) {
  const token = createToken();
  const prisma = getPrisma();

  await prisma.session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt: new Date(Date.now() + ttlMs(SESSION_TTL_DAYS)),
      ip: meta.ip,
      userAgent: meta.userAgent?.slice(0, 300),
    },
  });

  return token;
}

/** Текущий пользователь по cookie. Читает базу, ничего не меняет. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await getPrisma().session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });

  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;

  return {
    id: session.user.id,
    login: session.user.login,
    role: session.user.role,
    mustChangePassword: session.user.mustChangePassword,
  };
}

/** Продление сессии при активности: вызывается из /api/auth/me. */
export async function renewSession(token: string): Promise<{ daysLeft: number } | null> {
  const prisma = getPrisma();
  const hash = hashToken(token);

  const session = await prisma.session.findUnique({ where: { tokenHash: hash } });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;

  const now = new Date();
  const renewAfter = new Date(now.getTime() + ttlMs(RENEW_BEFORE_DAYS));

  if (session.expiresAt < renewAfter) {
    await prisma.session.update({
      where: { id: session.id },
      data: { lastUsedAt: now, expiresAt: new Date(now.getTime() + ttlMs(SESSION_TTL_DAYS)) },
    });
  } else {
    await prisma.session.update({ where: { id: session.id }, data: { lastUsedAt: now } });
  }

  return { daysLeft: SESSION_TTL_DAYS };
}

export async function revokeCurrentSession(token: string) {
  await getPrisma().session.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllSessions(userId: string) {
  await getPrisma().session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export function requestIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') ?? 'unknown';
}

export interface ThrottleRule {
  limit: number;
  windowMs: number;
  blockMs: number;
}

export interface ThrottleResult {
  blocked: boolean;
  retryAfterSeconds: number;
}

/** Счётчик попыток: одна запись на (область, ключ), окно и срок блокировки в записи. */
export async function bumpThrottle(
  scope: string,
  key: string,
  rule: ThrottleRule,
): Promise<ThrottleResult> {
  const prisma = getPrisma();
  const now = new Date();
  const where = { scope_key: { scope, key } };
  const existing = await prisma.throttleCounter.findUnique({ where });

  if (existing?.blockedUntil && existing.blockedUntil > now) {
    return {
      blocked: true,
      retryAfterSeconds: Math.ceil((existing.blockedUntil.getTime() - now.getTime()) / 1000),
    };
  }

  if (!existing) {
    await prisma.throttleCounter.create({ data: { scope, key, count: 1 } });
    return { blocked: false, retryAfterSeconds: 0 };
  }

  const windowEnd = new Date(existing.windowStart.getTime() + rule.windowMs);
  if (windowEnd < now) {
    await prisma.throttleCounter.update({
      where,
      data: { count: 1, windowStart: now, blockedUntil: null },
    });
    return { blocked: false, retryAfterSeconds: 0 };
  }

  const count = existing.count + 1;
  if (count > rule.limit) {
    const blockedUntil = new Date(now.getTime() + rule.blockMs);
    await prisma.throttleCounter.update({ where, data: { count, blockedUntil } });
    return { blocked: true, retryAfterSeconds: Math.ceil(rule.blockMs / 1000) };
  }

  await prisma.throttleCounter.update({ where, data: { count } });
  return { blocked: false, retryAfterSeconds: 0 };
}

export async function resetThrottle(scope: string, key: string) {
  await getPrisma().throttleCounter.deleteMany({ where: { scope, key } });
}

export async function writeAudit(entry: {
  actorId?: string | null;
  subjectId?: string | null;
  action: string;
  details?: Record<string, unknown>;
}) {
  await getPrisma().auditLog.create({
    data: {
      actorId: entry.actorId ?? null,
      subjectId: entry.subjectId ?? null,
      action: entry.action,
      details: entry.details as never,
    },
  });
}

export function safeNext(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/';
  return value;
}

export function isStaff(user: CurrentUser | null): boolean {
  return user?.role === 'ADMIN' || user?.role === 'OWNER';
}
