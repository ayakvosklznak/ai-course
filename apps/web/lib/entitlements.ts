import { isEntitlementActive, normalizeLogin } from '@ai-course/core';
import { getCourses } from './content';
import { getPrisma } from './db';

export interface ProductOption {
  slug: string;
  title: string;
}

/** Продукты, к которым можно выдать доступ: те же курсы, что видит читалка. */
export function listProducts(): ProductOption[] {
  return getCourses().map((course) => ({ slug: course.dir, title: course.title }));
}

export function productTitle(slug: string): string {
  return listProducts().find((product) => product.slug === slug)?.title ?? slug;
}

export function isKnownProduct(slug: string): boolean {
  return listProducts().some((product) => product.slug === slug);
}

/** Единственная точка проверки: её используют квизы и будущее закрытие глав. */
export async function hasActiveEntitlement(userId: string, productSlug: string): Promise<boolean> {
  const entitlements = await getPrisma().entitlement.findMany({
    where: { userId, productSlug, revokedAt: null },
    select: { revokedAt: true, validUntil: true },
  });

  return entitlements.some((entitlement) => isEntitlementActive(entitlement));
}

export interface GrantInput {
  login: string;
  productSlug: string;
  validUntil: Date | null;
  actorId: string;
  note?: string;
  source?: string;
}

export type GrantResult =
  | { action: 'granted' | 'extended'; userId: string; entitlementId: string }
  | { action: 'unknown-product' | 'invalid-login' };

/**
 * Выдаёт доступ. Если у ученика уже есть действующий доступ к продукту — продлевает его,
 * а не создаёт второй: проверка и запись идут в одной транзакции.
 */
export async function grantAccess(input: GrantInput): Promise<GrantResult> {
  if (!isKnownProduct(input.productSlug)) return { action: 'unknown-product' };

  const login = normalizeLogin(input.login);
  if (!login) return { action: 'invalid-login' };

  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    const user =
      (await tx.user.findUnique({ where: { login } })) ??
      (await tx.user.create({ data: { login, role: 'STUDENT' } }));

    const active = await tx.entitlement.findFirst({
      where: { userId: user.id, productSlug: input.productSlug, revokedAt: null },
      orderBy: { grantedAt: 'desc' },
    });

    if (active) {
      const updated = await tx.entitlement.update({
        where: { id: active.id },
        data: {
          validUntil: input.validUntil,
          note: input.note ?? active.note,
          source: input.source ?? active.source,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: input.actorId,
          subjectId: user.id,
          action: 'entitlement.extended',
          details: {
            productSlug: input.productSlug,
            validUntil: input.validUntil?.toISOString() ?? null,
          },
        },
      });

      return { action: 'extended', userId: user.id, entitlementId: updated.id };
    }

    const created = await tx.entitlement.create({
      data: {
        userId: user.id,
        productSlug: input.productSlug,
        grantedBy: input.actorId,
        validUntil: input.validUntil,
        note: input.note,
        source: input.source ?? 'manual',
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        subjectId: user.id,
        action: 'entitlement.granted',
        details: {
          productSlug: input.productSlug,
          validUntil: input.validUntil?.toISOString() ?? null,
        },
      },
    });

    return { action: 'granted', userId: user.id, entitlementId: created.id };
  });
}

export type RevokeResult = 'revoked' | 'already-revoked' | 'not-found';

export async function revokeAccess(
  entitlementId: string,
  reason: string,
  actorId: string,
): Promise<RevokeResult> {
  const prisma = getPrisma();
  const entitlement = await prisma.entitlement.findUnique({ where: { id: entitlementId } });
  if (!entitlement) return 'not-found';
  if (entitlement.revokedAt) return 'already-revoked';

  await prisma.$transaction(async (tx) => {
    await tx.entitlement.update({
      where: { id: entitlementId },
      data: { revokedAt: new Date(), revokedBy: actorId, revokeReason: reason },
    });

    await tx.auditLog.create({
      data: {
        actorId,
        subjectId: entitlement.userId,
        action: 'entitlement.revoked',
        details: { productSlug: entitlement.productSlug, reason },
      },
    });
  });

  return 'revoked';
}

export interface PanelEntitlement {
  id: string;
  productSlug: string;
  productTitle: string;
  validUntil: Date | null;
  revokedAt: Date | null;
  revokeReason: string | null;
  active: boolean;
}

export async function entitlementsOf(userId: string): Promise<PanelEntitlement[]> {
  const rows = await getPrisma().entitlement.findMany({
    where: { userId },
    orderBy: { grantedAt: 'desc' },
  });

  return rows.map((row) => ({
    id: row.id,
    productSlug: row.productSlug,
    productTitle: productTitle(row.productSlug),
    validUntil: row.validUntil,
    revokedAt: row.revokedAt,
    revokeReason: row.revokeReason,
    active: isEntitlementActive(row),
  }));
}

export interface StudentSummary {
  id: string;
  login: string;
  contact: string | null;
  role: string;
  activeCount: number;
}

export async function searchStudents(query: string): Promise<StudentSummary[]> {
  const prisma = getPrisma();
  const login = normalizeLogin(query);

  const users = await prisma.user.findMany({
    where: login ? { login: { contains: login } } : {},
    orderBy: { createdAt: 'desc' },
    take: 20,
    include: { entitlements: true },
  });

  return users.map((user) => ({
    id: user.id,
    login: user.login,
    contact: user.contact,
    role: user.role,
    activeCount: user.entitlements.filter((entitlement) => isEntitlementActive(entitlement)).length,
  }));
}

export function accessLetter(
  login: string,
  productSlug: string,
  validUntil: Date | null,
): string {
  const validity = validUntil ? `Доступ действует до ${validUntil.toLocaleDateString('ru-RU')}.` : 'Доступ бессрочный.';
  return [
    `Доступ к курсу «${productTitle(productSlug)}» открыт.`,
    '',
    `Логин: ${login}`,
    'Адрес входа: /login',
    validity,
    '',
    'Если вы ещё не регистрировались — зарегистрируйтесь с этим логином и своим паролем.',
    'Пароль не приходит на почту: если забудете — напишите администратору.',
  ].join('\n');
}
